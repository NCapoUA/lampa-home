/*!
 * Кадр · Netflix-вигляд для Лампи
 * Легкий плагін інтерфейсу: великий банер з трейлером на головній,
 * трейлер на тлі картки фільму, охайні ряди постерів.
 *
 * Плагін змінює лише вигляд і показує офіційні трейлери з TMDB (YouTube).
 * Він не додає жодних джерел фільмів.
 *
 * Написано на ES5 без залежностей, щоб працювало на старих рушіях webOS.
 * Версія 1.0.0
 */
(function () {
    'use strict';

    if (window.kadr_netflix_ready) return;
    window.kadr_netflix_ready = true;

    var VERSION = '1.0.0';

    // ─── Налаштування ─────────────────────────────────────────────────────

    var DEFAULTS = {
        kadr_enabled: true,      // увімкнути новий вигляд
        kadr_hero: true,         // банер на головній
        kadr_hero_trailer: true, // трейлер у банері
        kadr_full_trailer: true, // трейлер на тлі картки
        kadr_sound: true,        // зі звуком
        kadr_delay: '2500',      // скільки чекати на картці до старту трейлера, мс
        kadr_hero_size: '45'     // висота банера, % екрана
    };

    function field(name) {
        var v = Lampa.Storage.get(name, DEFAULTS[name]);
        if (v === 'true') return true;
        if (v === 'false') return false;
        return v;
    }

    function on(name) {
        return field('kadr_enabled') && field(name) === true;
    }

    function trailersAllowed() {
        var s = window.lampa_settings;
        return !(s && s.disable_features && s.disable_features.trailers);
    }

    // ─── Дрібниці ─────────────────────────────────────────────────────────

    function bridgeBase() {
        var base = '';
        try { base = Lampa.Manifest.github_lampa; } catch (e) {}
        return base || 'https://yumata.github.io/lampa/';
    }

    function img(path, size) {
        if (!path) return '';
        try { return Lampa.Api.img(path, size); } catch (e) {}
        return 'https://image.tmdb.org/t/p/' + size + path;
    }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function methodOf(card) {
        if (card.method === 'tv' || card.method === 'movie') return card.method;
        return (card.name || card.original_name || card.first_air_date) ? 'tv' : 'movie';
    }

    function yearOf(card) {
        var d = card.release_date || card.first_air_date || '';
        return d ? String(d).slice(0, 4) : '';
    }

    function lang() {
        try { return Lampa.Storage.field('tmdb_lang') || 'uk'; } catch (e) { return 'uk'; }
    }

    // Обираємо найкращий трейлер: YouTube, мова інтерфейсу, тип Trailer, офіційний, новіший
    function pickTrailer(results) {
        if (!results || !results.length) return null;
        var my = lang();
        var best = null, bestScore = -1;

        for (var i = 0; i < results.length; i++) {
            var v = results[i];
            if (!v || !v.key || (v.site && v.site !== 'YouTube')) continue;

            var score = 0;
            if (v.iso_639_1 === my) score += 100;
            else if (v.iso_639_1 === 'en') score += 40;
            if (v.type === 'Trailer') score += 30;
            else if (v.type === 'Teaser') score += 15;
            if (v.official) score += 10;
            var t = v.published_at ? new Date(v.published_at).getTime() : 0;
            score += t ? t / 1e13 : 0; // новіший трохи вище

            if (score > bestScore) { bestScore = score; best = v; }
        }
        return best;
    }

    // Кеш у пам'яті, щоб не питати TMDB вдруге за сеанс
    var videoCache = {};

    function loadTrailer(card, done) {
        var key = methodOf(card) + '_' + card.id;
        if (videoCache.hasOwnProperty(key)) return done(videoCache[key]);

        var api = Lampa.Api && Lampa.Api.sources && Lampa.Api.sources.tmdb;
        if (!api || !api.videos) return done(null);

        api.videos({ method: methodOf(card), id: card.id }, function (json) {
            videoCache[key] = pickTrailer(json && json.results);
            done(videoCache[key]);
        }, function () {
            done(null);
        });
    }

    // ─── Плеєр трейлера (через міст YouTube, який використовує сама Лампа) ──

    /**
     * Один плеєр = один iframe. На слабкому ТВ ніколи не тримаємо два одночасно.
     */
    function TrailerPlayer(container, opts) {
        opts = opts || {};

        var self = this;
        var frame = null;
        var frameWindow = null;
        var bridgeId = '';
        var videoKey = '';
        var playing = false;
        var muted = false;
        var lastTime = 0;
        var waitTimer = null;
        var showTimer = null;

        this.active = false;

        function post(type, data) {
            try {
                if (frameWindow) frameWindow.postMessage({ bridgeId: bridgeId, type: type, data: data || {} }, '*');
            } catch (e) {}
        }

        function onMessage(event) {
            var d = event.data;
            if (!d || d.bridgeId !== bridgeId) return;

            if (d.type === 'ready') {
                clearTimeout(waitTimer);
                // Якщо за 6 с відео не пішло зі звуком, телевізор, імовірно,
                // не дозволив автозапуск звуку. Пробуємо без звуку.
                waitTimer = setTimeout(function () {
                    if (!playing && !muted && self.active) {
                        if (opts.onSoundBlocked) opts.onSoundBlocked();
                        restart(true);
                    }
                }, 6000);
            }
            else if (d.type === 'stateChange') {
                var st = d.data ? d.data.state : -1;
                if (st === 1) {
                    if (!playing) {
                        playing = true;
                        clearTimeout(waitTimer);
                        // невелика пауза, щоб сховати чорний кадр і логотип на старті
                        clearTimeout(showTimer);
                        showTimer = setTimeout(function () {
                            container.classList.add('kadr-video--show');
                            if (opts.onPlay) opts.onPlay(muted);
                        }, 600);
                    }
                }
                else if (st === 0) {
                    self.stop();
                    if (opts.onEnd) opts.onEnd();
                }
            }
            else if (d.type === 'time') {
                if (d.data && typeof d.data.currentTime === 'number') lastTime = d.data.currentTime;
            }
            else if (d.type === 'error') {
                self.stop();
                if (opts.onEnd) opts.onEnd();
            }
        }

        function build(key, mute, start) {
            destroyFrame();

            bridgeId = 'kadr_' + Math.random().toString(36).slice(2);
            videoKey = key;
            muted = !!mute;
            playing = false;

            var url = bridgeBase() + 'youtube.html?bridgeId=' + bridgeId +
                '&videoId=' + encodeURIComponent(key) +
                '&autoplay=1&controls=0&mute=' + (muted ? 1 : 0) +
                '&start=' + Math.max(0, Math.floor(start || 0));

            frame = document.createElement('iframe');
            frame.className = 'kadr-video__frame';
            frame.setAttribute('frameborder', '0');
            frame.setAttribute('tabindex', '-1');
            frame.setAttribute('allow', 'autoplay; encrypted-media');
            frame.onload = function () {
                try { frameWindow = frame.contentWindow; } catch (e) {}
            };
            frame.src = url;

            container.appendChild(frame);
            self.active = true;
        }

        function restart(mute) {
            build(videoKey, mute, lastTime);
        }

        function destroyFrame() {
            clearTimeout(waitTimer);
            clearTimeout(showTimer);
            if (frame) {
                post('destroy');
                frame.onload = null;
                try { frame.src = 'about:blank'; } catch (e) {}
                if (frame.parentNode) frame.parentNode.removeChild(frame);
            }
            frame = null;
            frameWindow = null;
            playing = false;
        }

        this.play = function (key, wantSound) {
            lastTime = 0;
            build(key, !wantSound, 0);
        };

        this.isMuted = function () { return muted; };
        this.isPlaying = function () { return playing; };

        this.stop = function () {
            container.classList.remove('kadr-video--show');
            destroyFrame();
            self.active = false;
        };

        window.addEventListener('message', onMessage);

        this.destroy = function () {
            self.stop();
            window.removeEventListener('message', onMessage);
        };
    }

    // ─── Стилі ────────────────────────────────────────────────────────────

    function css() {
        var size = parseInt(field('kadr_hero_size'), 10) || 45;

        return '' +
        /* загальний темний фон як у Netflix */
        'body.kadr-on{background:#141414}' +
        'body.kadr-on .background{opacity:.35}' +

        /* ряди */
        'body.kadr-on .items-line__title{font-weight:700;font-size:1.35em;color:#e5e5e5}' +
        'body.kadr-on .items-line__head{margin-bottom:.4em}' +

        /* картки: заокруглення, без підписів року, тонка біла рамка у фокусі */
        'body.kadr-on .card__view{border-radius:.35em;overflow:hidden}' +
        'body.kadr-on .card__img{border-radius:.35em}' +
        'body.kadr-on .card__age{display:none}' +
        'body.kadr-on .card__title{font-size:.95em;opacity:.75}' +
        'body.kadr-on .card.focus .card__title{opacity:1}' +
        'body.kadr-on .card.focus .card__view::after,body.kadr-on .card.hover .card__view::after{border-color:#fff !important;border-width:.25em !important;border-radius:.6em !important;box-shadow:none !important}' +

        /* банер */
        '.kadr-hero{position:relative;height:' + size + 'vh;margin:0 0 .5em;overflow:hidden;background:#141414}' +
        '.kadr-hero__img,.kadr-video{position:absolute;top:0;right:0;width:78%;height:100%}' +
        '.kadr-hero__img{background:#141414 no-repeat 50% 25%/cover;opacity:0;transition:opacity .35s}' +
        '.kadr-hero__img.kadr-show{opacity:1}' +
        '.kadr-video{overflow:hidden;opacity:0;transition:opacity .5s}' +
        '.kadr-video--show{opacity:1}' +
        '.kadr-video__frame{position:absolute;left:0;top:50%;width:100%;height:56.25vw;' +
            '-webkit-transform:translateY(-50%);transform:translateY(-50%);border:0;pointer-events:none}' +
        '.kadr-hero .kadr-video__frame{height:43.875vw}' + /* 78% ширини · 9/16 */
        '.kadr-hero__shade{position:absolute;top:0;left:0;right:0;bottom:0;' +
            'background:linear-gradient(90deg,#141414 22%,rgba(20,20,20,.85) 35%,rgba(20,20,20,0) 65%),' +
            'linear-gradient(0deg,#141414 0,rgba(20,20,20,0) 30%)}' +
        '.kadr-hero__info{position:absolute;left:1.5em;bottom:1.2em;width:42%}' +
        '.kadr-hero__title{font-size:2.6em;font-weight:800;line-height:1.1;margin-bottom:.25em;' +
            'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
        '.kadr-hero__meta{font-size:1.05em;color:#bcbcbc;margin-bottom:.6em}' +
        '.kadr-hero__meta b{color:#46d369;font-weight:700;margin-right:.6em}' +
        '.kadr-hero__descr{font-size:1.05em;line-height:1.4;color:#e5e5e5;' +
            'display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}' +
        '.kadr-badge{display:inline-block;margin-top:.7em;padding:.25em .6em;border-radius:.3em;' +
            'background:rgba(0,0,0,.6);font-size:.85em;color:#ddd}' +
        '.kadr-badge.hide{display:none}' +

        /* картка фільму: трейлер на все тло */
        '.kadr-full-bg{position:absolute;top:0;left:0;right:0;height:100%;overflow:hidden;z-index:0;pointer-events:none}' +
        '.kadr-full-bg .kadr-video{width:100%}' +
        '.kadr-full-bg__shade{position:absolute;top:0;left:0;right:0;bottom:0;' +
            'background:linear-gradient(90deg,rgba(20,20,20,.92) 0,rgba(20,20,20,.55) 40%,rgba(20,20,20,0) 70%),' +
            'linear-gradient(0deg,#141414 0,rgba(20,20,20,0) 45%)}' +
        '.kadr-full-bg.kadr-dim .kadr-video{opacity:.18}' +
        '.kadr-full .activity__body{z-index:1}' +
        'body.kadr-on .kadr-full .full-start-new__left{display:none}' +
        'body.kadr-on .kadr-full .full-start-new__title{font-size:3.2em;font-weight:800}' +
        'body.kadr-on .full-start__button.kadr-btn--on{background:#fff;color:#000}' +

        /* без важких ефектів для слабкого процесора */
        'body.kadr-on .card__view::after{transition:none !important}';
    }

    var styleEl = null;

    function applyCss() {
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'kadr-netflix-css';
            document.head.appendChild(styleEl);
        }
        styleEl.textContent = css();
        document.body.classList.toggle('kadr-on', field('kadr_enabled') === true);
    }

    // ─── Банер на головній ───────────────────────────────────────────────

    var hero = null; // {object, el, player, card, timers}

    function heroCreate(object) {
        var comp = object.activity && object.activity.component;
        if (!comp || !comp.scroll || !comp.scroll.minus || !comp.html || !comp.html.insertBefore) return;
        if (hero && hero.object === object) return;

        heroDestroy();

        var el = document.createElement('div');
        el.className = 'kadr-hero';
        el.innerHTML =
            '<div class="kadr-hero__img"></div>' +
            '<div class="kadr-video"></div>' +
            '<div class="kadr-hero__shade"></div>' +
            '<div class="kadr-hero__info">' +
                '<div class="kadr-hero__title"></div>' +
                '<div class="kadr-hero__meta"></div>' +
                '<div class="kadr-hero__descr"></div>' +
                '<div class="kadr-badge hide"></div>' +
            '</div>';

        comp.html.insertBefore(el, comp.html.firstChild);

        // Скрол рядів стає нижчим на висоту банера
        comp.scroll.minus(el);
        try { Lampa.Layer.update(object.activity.render(true)); } catch (e) {}

        var badge = el.querySelector('.kadr-badge');

        hero = {
            object: object,
            el: el,
            img: el.querySelector('.kadr-hero__img'),
            title: el.querySelector('.kadr-hero__title'),
            meta: el.querySelector('.kadr-hero__meta'),
            descr: el.querySelector('.kadr-hero__descr'),
            badge: badge,
            card: null,
            infoTimer: null,
            trailerTimer: null,
            imgLoader: null,
            player: new TrailerPlayer(el.querySelector('.kadr-video'), {
                onPlay: function (isMuted) {
                    if (isMuted) {
                        badge.textContent = 'Трейлер без звуку: телевізор не дозволив автозвук';
                        badge.classList.remove('hide');
                    }
                    else badge.classList.add('hide');
                },
                onEnd: function () { badge.classList.add('hide'); }
            })
        };
    }

    function heroDestroy() {
        if (!hero) return;
        clearTimeout(hero.infoTimer);
        clearTimeout(hero.trailerTimer);
        if (hero.imgLoader) hero.imgLoader.onload = null;
        hero.player.destroy();
        if (hero.el.parentNode) hero.el.parentNode.removeChild(hero.el);
        hero = null;
    }

    function heroStopVideo() {
        if (!hero) return;
        clearTimeout(hero.trailerTimer);
        hero.player.stop();
        hero.badge.classList.add('hide');
    }

    function heroShow(card) {
        if (!hero) return;
        var h = hero;
        h.card = card;

        heroStopVideo();

        // Текст оновлюємо з невеликою затримкою, щоб швидке гортання не гальмувало
        clearTimeout(h.infoTimer);
        h.infoTimer = setTimeout(function () {
            if (!hero || h.card !== card) return;

            h.title.textContent = card.title || card.name || '';

            var meta = [];
            var vote = parseFloat(card.vote_average);
            var metaHtml = vote ? '<b>' + esc(vote.toFixed(1)) + '</b>' : '';
            var y = yearOf(card);
            if (y) meta.push(y);
            if (methodOf(card) === 'tv') meta.push('Серіал');
            h.meta.innerHTML = metaHtml + esc(meta.join(' · '));
            h.descr.textContent = card.overview || '';

            // Тло: беремо backdrop середнього розміру і показуємо лише після завантаження
            var src = img(card.backdrop_path, 'w1280') || img(card.poster_path, 'w780');
            h.img.classList.remove('kadr-show');
            if (h.imgLoader) h.imgLoader.onload = null;
            if (src) {
                var loader = new Image();
                h.imgLoader = loader;
                loader.onload = function () {
                    if (!hero || h.card !== card) return;
                    h.img.style.backgroundImage = 'url("' + src.replace(/"/g, '%22') + '")';
                    h.img.classList.add('kadr-show');
                };
                loader.src = src;
            }
        }, 200);

        if (!on('kadr_hero_trailer') || !trailersAllowed() || card.adult) return;

        var delay = parseInt(field('kadr_delay'), 10) || 2500;

        h.trailerTimer = setTimeout(function () {
            if (!hero || h.card !== card || !isActive(h.object)) return;

            loadTrailer(card, function (video) {
                if (!hero || h.card !== card || !isActive(h.object) || !video) return;
                h.player.play(video.key, field('kadr_sound') === true);
            });
        }, delay);
    }

    function isActive(object) {
        try { return Lampa.Activity.active() === object; } catch (e) { return false; }
    }

    // ─── Трейлер на тлі картки фільму ───────────────────────────────────

    var full = null; // {object, el, player, button}

    function fullDestroy() {
        if (!full) return;
        full.player.destroy();
        if (full.el.parentNode) full.el.parentNode.removeChild(full.el);
        if (full.slide) full.slide.classList.remove('kadr-full');
        full = null;
    }

    function fullCreate(e) {
        if (!field('kadr_enabled')) return;

        var object = e.object;
        var slide = object && object.activity && object.activity.render(true);
        if (!slide) return;

        fullDestroy();

        slide.classList.add('kadr-full');

        var el = document.createElement('div');
        el.className = 'kadr-full-bg';
        el.innerHTML = '<div class="kadr-video"></div><div class="kadr-full-bg__shade"></div>';
        slide.insertBefore(el, slide.firstChild);

        var movie = e.data && e.data.movie;
        var video = pickTrailer(e.data && e.data.videos && e.data.videos.results);

        full = {
            object: object,
            slide: slide,
            el: el,
            video: video,
            button: null,
            player: new TrailerPlayer(el.querySelector('.kadr-video'), {
                onPlay: function () { setBtn(true); },
                onEnd: function () { setBtn(false); }
            })
        };

        function setBtn(state) {
            if (full && full.button) full.button.toggleClass('kadr-btn--on', state);
        }

        if (!video || !trailersAllowed() || (movie && movie.adult)) return;

        // Кнопка «Трейлер»: вмикає трейлер зі звуком або вимикає його.
        // Натискання кнопки на пульті дає телевізору дозвіл на звук,
        // тому це надійний запасний шлях, якщо автозвук заблоковано.
        var body = e.body || $(slide);
        var buttons = body.find('.full-start-new__buttons, .full-start__buttons').eq(0);
        if (buttons.length) {
            var btn = $('<div class="full-start__button selector kadr-btn">' +
                '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>' +
                '<span>Трейлер</span></div>');

            btn.on('hover:enter', function () {
                if (!full) return;
                if (full.player.active && !full.player.isMuted()) {
                    full.player.stop();
                    setBtn(false);
                }
                else full.player.play(full.video.key, true);
            });

            var play = buttons.find('.button--play');
            if (play.length) play.after(btn);
            else buttons.prepend(btn);

            full.button = btn;
        }

        if (!on('kadr_full_trailer')) return;

        var delay = Math.min(parseInt(field('kadr_delay'), 10) || 2500, 1500);
        var me = full;

        setTimeout(function () {
            if (full !== me || !isActive(object)) return;
            me.player.play(video.key, field('kadr_sound') === true);
        }, delay);
    }

    // ─── Події Лампи ─────────────────────────────────────────────────────

    function onFocusCapture(ev) {
        var t = ev.target;
        if (!t) return;

        // Головна: фокус на картці оновлює банер
        if (hero && t.card_data && hero.el.parentNode && hero.object.activity &&
            hero.object.activity.render(true).contains(t)) {
            var c = t.card_data;
            if (c && c.id && c !== hero.card && !c.profile_path) heroShow(c);
            return;
        }

        // Картка фільму: коли гортаєте нижче, приглушуємо відео
        if (full && full.slide.contains(t)) {
            var top = t.closest ? t.closest('.full-start-new, .full-start') : null;
            full.el.classList.toggle('kadr-dim', !top);
        }
    }

    function onActivity(e) {
        if (!field('kadr_enabled')) return;

        var isHeroScreen = e.component === 'main' || e.component === 'category';

        if (e.type === 'create' && isHeroScreen && on('kadr_hero')) {
            heroCreate(e.object);
        }

        if (e.type === 'start') {
            // інший екран став активним → зупиняємо чуже відео
            if (hero && hero.object !== e.object) heroStopVideo();
            if (full && full.object !== e.object) full.player.stop();

            // повернулись на головну → перезапускаємо банер для картки у фокусі
            if (hero && hero.object === e.object && hero.card) heroShow(hero.card);
        }

        if (e.type === 'destroy') {
            if (hero && hero.object === e.object) heroDestroy();
            if (full && full.object === e.object) fullDestroy();
        }
    }

    function onFull(e) {
        if (e.type === 'complite') fullCreate(e);
    }

    function stopAll() {
        heroStopVideo();
        if (full) full.player.stop();
    }

    // ─── Налаштування в меню Лампи ───────────────────────────────────────

    function addSettings() {
        if (!Lampa.SettingsApi) return;

        Lampa.SettingsApi.addComponent({
            component: 'kadr_netflix',
            name: 'Кадр · Netflix-вигляд',
            icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 2h3.2l5.6 13.6V2H18v20h-3.2L9.2 8.4V22H6z"/></svg>'
        });

        function trigger(name, title, descr) {
            Lampa.SettingsApi.addParam({
                component: 'kadr_netflix',
                param: { name: name, type: 'trigger', 'default': DEFAULTS[name] },
                field: { name: title, description: descr || '' },
                onChange: function () { applyCss(); }
            });
        }

        trigger('kadr_enabled', 'Новий вигляд', 'Вимкніть, щоб повернути звичайну Лампу');
        trigger('kadr_hero', 'Банер на головній', 'Великий банер з описом фільму у фокусі. Діє після перезаходу на головну');
        trigger('kadr_hero_trailer', 'Трейлер у банері', 'Запускається, коли ви затримались на картці');
        trigger('kadr_full_trailer', 'Трейлер у картці фільму', 'Грає на тлі сторінки фільму');
        trigger('kadr_sound', 'Трейлери зі звуком', 'Якщо телевізор не дозволить, трейлер піде без звуку');

        Lampa.SettingsApi.addParam({
            component: 'kadr_netflix',
            param: {
                name: 'kadr_delay', type: 'select', 'default': DEFAULTS.kadr_delay,
                values: { '1500': '1,5 секунди', '2500': '2,5 секунди', '4000': '4 секунди' }
            },
            field: { name: 'Затримка перед трейлером', description: 'Довша затримка менше навантажує телевізор, коли швидко гортаєте' }
        });

        Lampa.SettingsApi.addParam({
            component: 'kadr_netflix',
            param: {
                name: 'kadr_hero_size', type: 'select', 'default': DEFAULTS.kadr_hero_size,
                values: { '35': 'Малий', '45': 'Середній', '55': 'Великий' }
            },
            field: { name: 'Висота банера', description: 'Діє після перезаходу на головну' },
            onChange: function () { applyCss(); }
        });
    }

    // ─── Запуск ──────────────────────────────────────────────────────────

    function init() {
        applyCss();
        addSettings();

        // Події фокуса в Лампі не спливають, тому слухаємо на етапі захоплення
        document.addEventListener('hover:focus', onFocusCapture, true);

        Lampa.Listener.follow('activity', onActivity);
        Lampa.Listener.follow('full', onFull);

        // Відкрили справжній плеєр → трейлери замовкають
        try { Lampa.Player.listener.follow('start', stopAll); } catch (e) {}

        // Згорнули застосунок → зупиняємо відео
        document.addEventListener('visibilitychange', function () {
            if (document.hidden) stopAll();
        });

        // Якщо Лампа вже показує головну, коли плагін довантажився
        try {
            var act = Lampa.Activity.active();
            if (act && (act.component === 'main' || act.component === 'category') && on('kadr_hero')) heroCreate(act);
        } catch (e) {}

        console.log('Kadr', 'Netflix-вигляд', VERSION, 'готовий');
    }

    if (window.appready) init();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') init();
    });
})();
