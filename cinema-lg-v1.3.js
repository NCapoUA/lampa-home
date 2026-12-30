/*! Cinema LG for Lampa 1.3.0 | Independent television theme | ES5 */
(function () {
    'use strict';
    if (window.cinemaLGLoaded || !window.Lampa) return;
    window.cinemaLGLoaded = true;
    var L = window.Lampa, ns = 'cinema_lg_', root = document.body;
    var hero, stage, title, meta, desc, status, art, activeSlide, viewport, current, focusNode, heroStatus, inlineWrap, inlineInfo, fullRecord, fullRecords=[];
    var delayTimer, limitTimer, apiTimer, revealTimer, prefetchTimer, player, generation = 0, lastKey = '', playerState = false, attempted=false, lastController='';
    var style, enabled = false, observer, refreshTimer, menuBefore, episodesBefore, searchItem;
    var cache = {}, keys = [], trailerPending={}, trailerWarm=false, apiScript, started = false;
    var seasonStage, seasonBtn, seasonPrev, seasonNext, seasonCount, seasonLabel, seasonEyebrow, seasonList=[], seasonIndex=0, seasonKey='', seasonQuery='', seasonPending=false, seasonLastTry=0, seasonTick=null, seasonFlip=0;
    var seasonController='cinema_lg_season';
    var browse = {main:1,category:1,category_full:1,category_full_search:1,favorite:1,bookmarks:1,history:1,watch_history:1,feed:1,recomend:1,recommendations:1};
    function q(s,p){return (p||document).querySelector(s);}
    function el(tag,cls,parent){var n=document.createElement(tag);n.className=cls||'';if(parent)parent.appendChild(n);return n;}
    function field(key, fallback){try{var v=L.Storage.get(ns+key,fallback);return v===undefined||v===null?fallback:v;}catch(e){return fallback;}}
    function flag(key, def){var v=field(key,def);return v===true||v==='true'||v===1;}
    function live(){return enabled && !document.hidden && !playerState && !(L.Player&&L.Player.opened&&L.Player.opened());}
    function controller(){try{return L.Controller.enabled().name;}catch(e){return '';}}
    function contentActive(){var name=controller();return fullRecord?name==='full_start'||name==='content':(!name||name==='content'||name==='items_line'||name===seasonController);}
    function permitted(){
        var p=L.Account&&L.Account.Permit, ds=window.lampa_settings&&window.lampa_settings.disable_features;
        return !(p&&(p.child||p.child_small)) && !(ds&&ds.trailers);
    }
    function cardOf(n){while(n&&n!==root){if(n.classList&&n.classList.contains('card'))return n;n=n.parentNode;}return null;}
    function dataOf(n){if(!n)return null;var d=n.card_data;try{if(!d&&window.jQuery)d=window.jQuery(n).data('card');}catch(e){}return d&&typeof d==='object'?d:null;}
    function source(data){return data&&(data.source==='tmdb'||!data.source)?'tmdb':(data&&data.tmdb_id?'tmdb':'');}
    function method(d){return d.media_type==='tv'||d.name&&!d.title||d.first_air_date?'tv':'movie';}
    function keyOf(d){return d&&source(d)&& (d.tmdb_id||d.id)?method(d)+':'+(d.tmdb_id||d.id):'';}
    function isTitle(d){return d&&!d.adult&&d.media_type!=='person'&&!!(d.title||d.name)&&!!(d.backdrop_path||d.poster_path||d.backdrop||d.poster||d.cover);}
    function image(d,size){try{if(d.backdrop_path&&L.Api.sources.tmdb.img)return L.Api.sources.tmdb.img(d.backdrop_path,size||'w1280');if(d.poster_path&&L.Api.sources.tmdb.img)return L.Api.sources.tmdb.img(d.poster_path,'w500');}catch(e){}return d.backdrop||d.cover||d.poster||'';}
    function safeUrl(u){return typeof u==='string' && /^https?:\/\//i.test(u)&&!/[\n\r]/.test(u)?u:'';}
    function stopPreview(message){
        generation++;clearTimeout(delayTimer);clearTimeout(limitTimer);clearTimeout(apiTimer);clearTimeout(revealTimer);clearTimeout(prefetchTimer);
        delayTimer=limitTimer=apiTimer=revealTimer=prefetchTimer=null;
        if(player){try{player.destroy();}catch(e){}player=null;}
        if(stage){while(stage.firstChild)stage.removeChild(stage.firstChild);stage.classList.remove('cinema-lg-playing');stage.classList.remove('cinema-lg-loading');}
        if(status)status.textContent=message||'';
    }
    function closest(n,selector){while(n&&n!==root){if(n.matches&&n.matches(selector))return n;n=n.parentNode;}return null;}
    function removeInline(){
        if(focusNode)focusNode.classList.remove('cinema-lg-expanded');
        if(stage&&hero&&stage.parentNode===hero&&stage!==seasonStage)hero.removeChild(stage);
        if(inlineWrap&&inlineWrap.parentNode)inlineWrap.parentNode.removeChild(inlineWrap);
        if(inlineInfo&&inlineInfo.parentNode)inlineInfo.parentNode.removeChild(inlineInfo);
        inlineWrap=inlineInfo=null;
    }
    function removeHero(){
        stopPreview();removeInline();fullRecord=null;current=null;lastKey='';focusNode=null;
        if(hero&&hero.parentNode)hero.parentNode.removeChild(hero);
        if(viewport)viewport.classList.remove('cinema-lg-viewport');
        if(activeSlide)activeSlide.classList.remove('cinema-lg-browse','cinema-lg-row-mode');

        hero=stage=title=meta=desc=status=art=activeSlide=viewport=heroStatus=seasonStage=seasonBtn=seasonPrev=seasonNext=seasonCount=seasonLabel=seasonEyebrow=null;
    }
    function ensureHero(slide){
        if(slide===activeSlide&&hero&&hero.parentNode)return true;
        removeHero();
        var body=q('.activity__body',slide);if(!body)return false;
        var main=body.firstElementChild;
        var sc=main&&((main.classList.contains('scroll')&&main)||q('.scroll',main));
        if(!sc || !q('.card',sc))return false;
        activeSlide=slide;viewport=sc;
        hero=el('section','cinema-lg-hero');art=el('div','cinema-lg-art',hero);
        var text=el('div','cinema-lg-copy',hero);
        var eyebrow=el('div','cinema-lg-eyebrow',text);eyebrow.textContent='ВІДКРИЙ ДЛЯ СЕБЕ';seasonEyebrow=eyebrow;
        title=el('h1','cinema-lg-title',text);meta=el('div','cinema-lg-meta',text);
        desc=el('div','cinema-lg-desc',text);heroStatus=el('div','cinema-lg-status',text);status=heroStatus;
        var controls=el('div','cinema-lg-season-controls',text);
        seasonBtn=el('div','cinema-lg-season-action selector',controls);seasonBtn.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M7 3l14 9-14 9z"/></svg><span>Відкрити</span>';
        seasonPrev=el('div','cinema-lg-season-arrow',controls);seasonPrev.textContent='‹';
        seasonCount=el('div','cinema-lg-season-count',controls);
        seasonNext=el('div','cinema-lg-season-arrow',controls);seasonNext.textContent='›';
        seasonLabel=el('div','cinema-lg-season-tip',controls);seasonLabel.textContent='↑ До банера · ← → вибір';
        seasonStage=el('div','cinema-lg-stage cinema-lg-season-stage',hero);
        seasonBtn.addEventListener('hover:enter',openSeason);
        seasonPrev.addEventListener('click',function(){changeSeason(-1);});
        seasonNext.addEventListener('click',function(){changeSeason(1);});
        body.insertBefore(hero,main);slide.classList.add('cinema-lg-browse');sc.classList.add('cinema-lg-viewport');
        ensureSeason();return true;
    }
    function dateKyiv(now){
        now=now||new Date();
        var zones=['Europe/Kyiv','Europe/Kiev'];
        for(var i=0;i<zones.length;i++)try{
            var f=new Intl.DateTimeFormat('en-GB',{timeZone:zones[i],year:'numeric',month:'2-digit',day:'2-digit'});
            var parts=f.formatToParts(now),o={};
            parts.forEach(function(p){o[p.type]=Number(p.value);});
            if(o.year&&o.month&&o.day)return {y:o.year,m:o.month,d:o.day};
        }catch(e){}
        return {y:now.getFullYear(),m:now.getMonth()+1,d:now.getDate()};
    }
    function pad(n){return n<10?'0'+n:String(n);}
    function dateKey(d){return d.y+'-'+pad(d.m)+'-'+pad(d.d);}
    function seasonFor(d){
        // Ukrainian calendar; festive films are a mixture of current releases and classics.
        if(d.m===12||d.m===11&&d.d>=20||d.m===1&&d.d<=14)return {
            id:'christmas',label:'РІЗДВЯНІ ТА НОВОРІЧНІ ФІЛЬМИ',keywords:['christmas','new year',"new year's eve"],
            classics:[['Home Alone',1990],["Harry Potter and the Philosopher's Stone",2001,["Harry Potter and the Sorcerer's Stone"]],['The Grinch',2018],['The Holiday',2006]]};
        if(d.m<=2)return {id:'winter',label:'ЗИМОВИЙ КІНОВЕЧІР',keywords:['winter','snow'],
            classics:[['The Chronicles of Narnia: The Lion, the Witch and the Wardrobe',2005],['Frozen',2013],['The Grand Budapest Hotel',2014]]};
        if(d.m===10||d.m===11&&d.d<=7)return {id:'halloween',label:'HALLOWEEN · МОТОРОШНИЙ КІНОВЕЧІР',keywords:['halloween','haunted house'],
            classics:[['Hocus Pocus',1993],['Coraline',2009],['Halloween',1978]]};
        if(d.m<=5)return {id:'spring',label:'ВЕСНЯНИЙ НАСТРІЙ',keywords:['spring','easter'],
            classics:[['Pride & Prejudice',2005],['Enchanted',2007],['The Secret Garden',1993]]};
        if(d.m<=8)return {id:'summer',label:'ЛІТНІ ПРИГОДИ',keywords:['summer vacation','summer camp'],
            classics:[['Luca',2021],['Mamma Mia!',2008],['The Parent Trap',1998]]};
        return {id:'autumn',label:'ЗАТИШНІ ОСІННІ ВЕЧОРИ',keywords:['autumn','thanksgiving'],
            classics:[['Fantastic Mr. Fox',2009],['When Harry Met Sally...',1989],['Knives Out',2019]]};
    }
    function activeHome(){try{var a=L.Activity.active();return a&&a.component==='main';}catch(e){return false;}}
    function seasonEnabled(){return activeHome()&&flag('season',true)&&permitted()&&!!(L.Api&&L.Api.sources&&L.Api.sources.tmdb&&L.Api.sources.tmdb.get);}
    function exactName(n){return String(n||'').toLowerCase().replace(/[^a-z0-9]/g,'');}
    function seasonalMovie(m){
        if(!m||m.adult||m.media_type==='person'||!m.id||!m.title||!m.backdrop_path||!m.release_date)return false;
        try{if(L.Api.sources.tmdb.isAdult&&L.Api.sources.tmdb.isAdult(m))return false;}catch(e){}
        return true;
    }
    function trimMovie(m,kind){return {id:m.id,title:m.title,original_title:m.original_title||m.title,overview:m.overview||'',backdrop_path:m.backdrop_path,poster_path:m.poster_path,release_date:m.release_date,vote_average:m.vote_average,genre_ids:m.genre_ids||[],source:'tmdb',media_type:'movie',adult:false,cinemaSeasonKind:kind};}
    function queryTMDB(path,done){
        var api=L.Api.sources.tmdb,finished=false;
        var timer=setTimeout(function(){finish(null);},10000);
        function finish(data){if(finished)return;finished=true;clearTimeout(timer);done(data);}
        try{api.get(path,{page:1},finish,function(){finish(null);});}catch(e){finish(null);}
    }
    function loadSeason(spec,day,token,done){
        // Bounded public metadata lookups. No media downloads or extra keys.
        var classic=[],fresh=[],keywordIds=[],tasks=[],today=dateKey(day);
        var minYear=(day.y-1)+'-'+pad(day.m)+'-'+pad(day.m===2&&day.d===29?28:day.d);
        spec.classics.slice(0,4).forEach(function(c){tasks.push(function(next){
            queryTMDB('search/movie?query='+encodeURIComponent(c[0])+'&year='+c[1]+'&include_adult=false',function(json){
                var names=[c[0]].concat(c[2]||[]).map(exactName);
                var list=json&&json.results||[];
                for(var i=0;i<list.length;i++){var m=list[i];if(seasonalMovie(m)&&String(m.release_date).slice(0,4)===String(c[1])&&(names.indexOf(exactName(m.original_title))>=0||names.indexOf(exactName(m.title))>=0)){
                    classic.push(trimMovie(m,'Класика сезону'));break;
                }}
                next();
            });
        });});
        spec.keywords.slice(0,3).forEach(function(word){tasks.push(function(next){
            queryTMDB('search/keyword?query='+encodeURIComponent(word),function(json){
                (json&&json.results||[]).forEach(function(k){if(String(k.name||'').toLowerCase()===word&&Number(k.id)>0&&keywordIds.indexOf(k.id)<0)keywordIds.push(k.id);});
                next();
            });
        });});
        // Two requests at a time to avoid overloading the TV or TMDB.
        var pos=0,running=0,completed=0;
        function pump(){
            if(token!==seasonQuery)return;
            while(running<2&&pos<tasks.length){running++;tasks[pos++](function(){running--;completed++;pump();});}
            if(completed===tasks.length&&running===0){running=1;discover();}
        }
        function discover(){
            if(!keywordIds.length)return finish();
            var path='discover/movie?with_keywords='+encodeURIComponent(keywordIds.join('|'))+'&include_adult=false&primary_release_date.gte='+minYear+'&primary_release_date.lte='+today+'&sort_by=popularity.desc&vote_count.gte=5';
            queryTMDB(path,function(json){
                (json&&json.results||[]).forEach(function(m){if(fresh.length<4&&seasonalMovie(m)&&m.release_date>=minYear&&m.release_date<=today)fresh.push(trimMovie(m,'Новинка сезону'));});
                finish();
            });
        }
        function finish(){
            if(token!==seasonQuery)return;
            // Put requested seasonal classics first, with actual new seasonal releases interleaved.
            classic.sort(function(a,b){
                function rank(m){for(var i=0;i<spec.classics.length;i++){var c=spec.classics[i],names=[c[0]].concat(c[2]||[]).map(exactName);if(names.indexOf(exactName(m.original_title))>=0||names.indexOf(exactName(m.title))>=0)return i;}return 99;}
                return rank(a)-rank(b);
            });
            var result=[],seen={};
            for(var i=0;i<Math.max(classic.length,fresh.length);i++){
                [classic[i],fresh[i]].forEach(function(m){if(m&&!seen[m.id]){seen[m.id]=true;result.push(m);}});
            }
            done(result.slice(0,8));
        }
        pump();
    }
    function paintMovie(d){
        if(!hero||!d)return;
        var u=safeUrl(image(d)),poster='';try{if(d.poster_path)poster=safeUrl(L.Api.sources.tmdb.img(d.poster_path,'w500'));}catch(e){}
        art.style.backgroundImage=u?'url('+JSON.stringify(u)+')'+(poster&&poster!==u?',url('+JSON.stringify(poster)+')':''):(poster?'url('+JSON.stringify(poster)+')':'none');
        title.textContent=d.title||d.name;
        var bits=[],date=d.release_date||d.first_air_date;
        bits.push(method(d)==='tv'?'Серіал':'Фільм');
        if(date)bits.push(String(date).slice(0,4));
        if(Number(d.vote_average)>0)bits.push('★ '+Number(d.vote_average).toFixed(1));
        meta.textContent=bits.join(' · ');desc.textContent=d.overview||'Відкрий картку, щоб дізнатися більше.';
    }
    function paintSeason(){
        if(!hero||!seasonEnabled()||!seasonList.length)return;
        var d=seasonList[seasonIndex%seasonList.length],spec=seasonFor(dateKyiv());
        hero.classList.add('cinema-lg-season');seasonEyebrow.textContent=spec.label;
        paintMovie(d);
        meta.textContent=(d.cinemaSeasonKind||'Сезонна добірка')+' · '+meta.textContent;
        seasonCount.textContent=(seasonIndex+1)+' / '+seasonList.length;
        if(controller()!==seasonController)heroStatus.textContent='';
        seasonFlip=Date.now();
    }
    function ensureSeason(){
        if(!hero||!seasonEnabled()){if(hero)hero.classList.remove('cinema-lg-season');return;}
        var day=dateKyiv(),spec=seasonFor(day),lang='uk';try{lang=L.Storage.field('tmdb_lang')||'uk';}catch(e){}
        var key=dateKey(day)+'|'+spec.id+'|'+lang;
        if(seasonKey===key&&seasonList.length){if(!hero.classList.contains('cinema-lg-season'))paintSeason();return;}
        if(seasonQuery===key&&(seasonPending||Date.now()-seasonLastTry<300000))return;
        seasonList=[];seasonIndex=0;seasonKey=key;seasonQuery=key;
        if(hero.classList.contains('cinema-lg-season')){hero.classList.remove('cinema-lg-season');seasonEyebrow.textContent='ВІДКРИЙ ДЛЯ СЕБЕ';var fallback=dataOf(focusNode);if(isTitle(fallback))paintMovie(fallback);else{title.textContent='Сезонна добірка';meta.textContent='';desc.textContent='Підбираємо фільми для цієї пори року.';art.style.backgroundImage='none';}}
        var saved;try{saved=L.Storage.get(ns+'seasonal_cache',null);}catch(e){}
        if(saved&&saved.key===key&&Array.isArray(saved.movies)&&saved.movies.length){
            seasonList=saved.movies.filter(seasonalMovie).slice(0,8);if(seasonList.length){paintSeason();return;}
        }
        seasonPending=true;seasonLastTry=Date.now();
        loadSeason(spec,day,key,function(movies){
            if(key!==seasonQuery)return;
            seasonPending=false;seasonList=movies;seasonIndex=0;
            if(movies.length){try{L.Storage.set(ns+'seasonal_cache',{key:key,movies:movies});}catch(e){}}
            if(enabled&&activeHome()&&hero&&movies.length)paintSeason();
        });
    }
    function openSeason(){
        if(!seasonEnabled()||!seasonList.length)return;
        var d=seasonList[seasonIndex];stopPreview();
        try{if(L.Router&&L.Router.call)L.Router.call('full',d);else L.Activity.push({component:'full',id:d.id,method:'movie',source:'tmdb',card:d,title:d.title});}catch(e){}
    }
    function enterSeasonPreview(){
        if(!seasonList.length||!hero||!seasonStage||!live())return;
        stopPreview();removeInline();current=seasonList[seasonIndex];focusNode=null;lastKey='';stage=seasonStage;status=heroStatus;attempted=false;
        if(activeSlide)activeSlide.classList.remove('cinema-lg-row-mode');
        paintSeason();schedule();
    }
    function changeSeason(step){
        if(!seasonList.length)return;
        seasonIndex=(seasonIndex+step+seasonList.length)%seasonList.length;
        if(controller()===seasonController)enterSeasonPreview();else paintSeason();
    }
    function installSeasonController(){
        if(!L.Controller||!L.Controller.add)return;
        L.Controller.add(seasonController,{
            toggle:function(){
                if(!hero||!seasonList.length){L.Controller.toggle('content');return;}
                L.Controller.collectionSet(hero);L.Controller.collectionFocus(seasonBtn,hero);enterSeasonPreview();
            },
            left:function(){if(seasonIndex===0)L.Controller.toggle('menu');else changeSeason(-1);},
            right:function(){changeSeason(1);},
            up:function(){L.Controller.toggle('head');},
            down:function(){L.Controller.toggle('content');},
            back:function(){L.Controller.toggle('content');},
            enter:openSeason
        });
    }
    function hookSeasonUp(){
        if(!seasonEnabled()||!L.Controller||!L.Controller.enabled)return;
        var c=L.Controller.enabled().controller;
        if(!c||c.cinemaLGSeasonUp||typeof c.up!=='function')return;
        var original=c.up;
        c.cinemaLGSeasonUp=true;c.up=function(){
            var r=focusNode&&closest(focusNode,'.items-line'),first=activeSlide&&q('.items-line',activeSlide);
            if(enabled&&activeHome()&&seasonList.length&&r&&r===first&&hero&&!activeSlide.classList.contains('cinema-lg-row-mode')){L.Controller.toggle(seasonController);return;}
            return original.apply(this,arguments);
        };
    }
    function seasonHeartbeat(){
        if(!live()||!activeHome()||!hero)return;
        var before=seasonKey;ensureSeason();
        if(seasonList.length&&before===seasonKey&&Date.now()-seasonFlip>12000&&controller()!==seasonController&&!activeSlide.classList.contains('cinema-lg-row-mode')&&!player)changeSeason(1);
    }
    function updateHero(d,n){
        if(!hero||!isTitle(d))return;
        var k=keyOf(d)||String(d.id||d.title||d.name);
        if(k===lastKey&&focusNode===n)return;
        stopPreview();removeInline();attempted=false;current=d;lastKey=k;focusNode=n;stage=null;status=heroStatus;
        var u=safeUrl(image(d,'w780'));
        var bits=[], date=d.release_date||d.first_air_date;
        bits.push(method(d)==='tv'?'Серіал':'Фільм');
        if(date)bits.push(String(date).slice(0,4));
        if(Number(d.vote_average)>0)bits.push('★ '+Number(d.vote_average).toFixed(1));
        if(seasonEnabled()&&seasonList.length){if(!hero.classList.contains('cinema-lg-season'))paintSeason();}else{hero.classList.remove('cinema-lg-season');seasonEyebrow.textContent='ВІДКРИЙ ДЛЯ СЕБЕ';paintMovie(d);}
        var row=closest(n,'.items-line'), first=q('.items-line',activeSlide);
        // First row shares the banner. Once the viewer scrolls down, give the active row the full screen.
        if(activeSlide)activeSlide.classList.toggle('cinema-lg-row-mode',!!row&&row!==first);
        if(row&&q('.card__view',n)&&!n.classList.contains('card--collection')){
            n.classList.add('cinema-lg-expanded');
            inlineWrap=el('div','cinema-lg-inline-art',q('.card__view',n));
            if(u)inlineWrap.style.backgroundImage='url('+JSON.stringify(u)+')';
            stage=el('div','cinema-lg-stage cinema-lg-inline-stage',inlineWrap);
            inlineInfo=el('div','cinema-lg-inline-info',n);
            var md=el('div','cinema-lg-inline-meta',inlineInfo);md.textContent=bits.join(' · ');
            var ov=el('div','cinema-lg-inline-desc',inlineInfo);ov.textContent=d.overview||'Натисни OK, щоб відкрити фільм.';
            status=el('div','cinema-lg-inline-status',inlineInfo);
            if(heroStatus&&!hero.classList.contains('cinema-lg-season'))heroStatus.textContent='Натисни OK, щоб відкрити фільм';
        }else{
            stage=el('div','cinema-lg-stage',hero);
        }
        if(stage)stage.setAttribute('aria-label','Попередній перегляд офіційного трейлера');
        schedule();hookSeasonUp();
    }
    function keepNativeRows(e){
        // Reorder the component definitions, not the DOM or remote controller.
        // Lampa 3.5.8 emits full:start before rows are assembled and before build().
        var link=e&&e.link,data=e&&e.data;
        if(!enabled||!link||!data||!Array.isArray(link.rows)||typeof link.build!=='function'||link.cinemaLGRowsHook)return;
        if(data.movie&&data.movie.adult)return;
        var original=link.build;
        link.cinemaLGRowsHook=true;
        link.build=function(initial){
            link.build=original;link.cinemaLGRowsHook=false;
            if(!enabled||!Array.isArray(link.rows)||link.rows[0]!=='start')return original.call(this,initial);
            var rows=link.rows.slice(), ordered=[rows[0]], used=[rows[0]], i;
            function take(pred){for(var j=1;j<rows.length;j++)if(used.indexOf(rows[j])<0&&pred(rows[j])){ordered.push(rows[j]);used.push(rows[j]);return;}}
            // Series keep their episode navigation immediately accessible.
            if(data.movie&&method(data.movie)==='tv')take(function(r){return Array.isArray(r)&&r[0]==='episodes';});
            take(function(r){return Array.isArray(r)&&r[0]==='persons'&&data.persons&&r[1]&&r[1].results===data.persons.cast;});
            take(function(r){return Array.isArray(r)&&r[0]==='cards'&&r[1]===data.simular;});
            if(!data.simular||!data.simular.results||!data.simular.results.length)take(function(r){return Array.isArray(r)&&r[0]==='cards'&&r[1]===data.recomend;});
            for(i=1;i<rows.length;i++)if(used.indexOf(rows[i])<0)ordered.push(rows[i]);
            link.rows=ordered;
            return original.call(this,ordered.slice(0,typeof link.view==='number'?link.view:initial.length));
        };
    }
    function decorateFull(e){
        if(!enabled||!e||e.name!=='start'||!e.item||!e.data||!isTitle(e.data.movie)||!permitted())return;
        var n;try{n=e.item.render(true);}catch(x){return;}
        if(!n||!n.querySelector||!n.classList.contains('full-start-new')||n.cinemaLGFull)return;
        var poster=q('.full-start-new__poster',n), text=q('.full-start-new__right',n),nativeButtons=q('.full-start-new__buttons',n);
        if(!poster||!text||!nativeButtons)return;
        var d=e.data.movie,u=safeUrl(image(d));
        var rec={node:n,movie:d,data:e.data,nativePoster:poster,item:e.item};
        n.cinemaLGFull=rec;fullRecords.push(rec);n.classList.add('cinema-lg-full-start');
        rec.previewArt=el('div','cinema-lg-full-art',poster);
        if(u)rec.previewArt.style.backgroundImage='url('+JSON.stringify(u)+')';
        rec.stage=el('div','cinema-lg-stage cinema-lg-full-stage',rec.previewArt);
        rec.desc=el('div','cinema-lg-full-desc');
        rec.desc.textContent=d.overview||'';
        text.insertBefore(rec.desc,nativeButtons);
        rec.status=el('div','cinema-lg-full-status',text);
        var nativeTrailer=q('.buttons--container .view--trailer',n)||q('.view--trailer',n);
        if(nativeTrailer){
            rec.button=el('div','full-start__button selector cinema-lg-native-trailer');
            rec.button.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24"><path d="M7 3l14 9-14 9z" fill="currentColor"/></svg><span>Трейлер</span>';
            var play=q('.button--play',nativeButtons);
            if(play&&play.nextSibling)nativeButtons.insertBefore(rec.button,play.nextSibling);else nativeButtons.appendChild(rec.button);
            rec.button.addEventListener('hover:focus',function(){e.item.last=rec.button;});
            rec.button.addEventListener('hover:enter',function(){
                stopPreview();
                var event=document.createEvent('Event');event.initEvent('hover:enter',false,true);nativeTrailer.dispatchEvent(event);
            });
        }
        var chosen=selectTrailer(e.data.videos&&e.data.videos.results);
        var k=keyOf(d);if(k&&chosen){cache[k]=chosen;keys.push(k);if(keys.length>40)delete cache[keys.shift()];}
    }
    function refreshFull(slide){
        var n=q('.cinema-lg-full-start',slide),rec=n&&n.cinemaLGFull;
        if(!rec){if(fullRecord){stopPreview();fullRecord=null;stage=status=current=null;}return;}
        if(fullRecord!==rec){stopPreview();removeInline();fullRecord=rec;attempted=false;current=rec.movie;stage=rec.stage;status=rec.status;focusNode=null;lastKey='';}
        if(contentActive())schedule();
    }
    function cleanFull(){
        for(var i=0;i<fullRecords.length;i++){
            var r=fullRecords[i];
            [r.previewArt,r.desc,r.status,r.button].forEach(function(n){if(n&&n.parentNode)n.parentNode.removeChild(n);});
            r.node.classList.remove('cinema-lg-full-start');r.node.cinemaLGFull=null;
        }
        fullRecords=[];fullRecord=null;
    }
    function onFull(e){
        if(!enabled||!e)return;
        if(e.type==='start')keepNativeRows(e);
        else if(e.type==='build'&&e.name==='start')decorateFull(e);
        else if(e.type==='complite')queueRefresh();
    }
    function selectTrailer(list){
        var lang='uk';try{lang=String(L.Storage.field('tmdb_lang')||'uk').split(/[-_]/)[0];}catch(e){}
        return (list||[]).filter(function(v){return v&&v.official===true&&v.site==='YouTube'&&/^[A-Za-z0-9_-]{11}$/.test(v.key||'')&&/Trailer|Teaser/i.test(v.type||'');})
          .sort(function(a,b){function rank(v){return (v.iso_639_1===lang?50:v.iso_639_1==='en'?20:0)+(v.type==='Trailer'?10:0);}return rank(b)-rank(a);})[0]||null;
    }
    function getTrailer(d,cb){
        var k=keyOf(d);
        if(!k){cb(null);return;}
        if(cache.hasOwnProperty(k)){cb(cache[k]);return;}
        if(trailerPending[k]){trailerPending[k].push(cb);return;}
        var api=L.Api&&L.Api.sources&&L.Api.sources.tmdb;
        if(!api||typeof api.videos!=='function'){cb(null);return;}
        var id=d.tmdb_id||d.id;
        if(!/^[1-9]\d*$/.test(String(id))){cb(null);return;}
        var callbacks=trailerPending[k]=[cb], finished=false;
        var t=setTimeout(function(){finish(null,false);},9000);
        function finish(v,save){
            if(finished)return;finished=true;clearTimeout(t);delete trailerPending[k];
            if(save){cache[k]=v;keys.push(k);if(keys.length>40)delete cache[keys.shift()];}
            callbacks.forEach(function(f){f(v);});
        }
        try{api.videos({id:id,method:method(d),source:'tmdb'},function(result){finish(selectTrailer(result&&result.results),true);},function(){finish(null,false);});}catch(e){finish(null,false);}
    }
    function warmTrailerConnection(){
        if(trailerWarm)return;trailerWarm=true;
        ['https://yumata.github.io','https://www.youtube.com','https://i.ytimg.com'].forEach(function(origin){
            var n=el('link');n.rel='preconnect';n.href=origin;n.crossOrigin='anonymous';document.head.appendChild(n);
        });
        // Prepare only the API script on browsers. On webOS the official bridge owns the YouTube API.
        if(!useTVBridge()&&!window.YT&&!apiScript){apiScript=q('script[src="https://www.youtube.com/iframe_api"]');if(!apiScript){apiScript=el('script');apiScript.src='https://www.youtube.com/iframe_api';apiScript.async=true;document.head.appendChild(apiScript);}}
    }
    function previewValid(token){return token===generation&&!!stage&&!!status&&live()&&contentActive();}
    function revealTrailer(token){
        if(!previewValid(token))return;
        var first=!stage.classList.contains('cinema-lg-playing');
        if(!first)return;
        clearTimeout(revealTimer);revealTimer=null;clearTimeout(limitTimer);limitTimer=null;
        stage.classList.add('cinema-lg-playing');status.textContent='Офіційний трейлер';
        if(first&&!prefetchTimer){
            // One lookahead metadata lookup only; never prebuffer a second video.
            prefetchTimer=setTimeout(function(){
                prefetchTimer=null;if(!previewValid(token))return;
                var next=controller()===seasonController&&seasonList.length>1?seasonList[(seasonIndex+1)%seasonList.length]:dataOf(focusNode&&focusNode.nextElementSibling);
                if(isTitle(next)&&keyOf(next)!==keyOf(current))getTrailer(next,function(){});
            },600);
        }
    }
    function waitForLoop(token){
        if(!previewValid(token))return false;
        clearTimeout(revealTimer);revealTimer=null;clearTimeout(limitTimer);
        stage.classList.remove('cinema-lg-playing');
        status.textContent='Повтор трейлера…';
        limitTimer=setTimeout(function(){if(token===generation)stopPreview('Трейлер недоступний — відкрий картку');},10000);
        return true;
    }
    function loadYT(token,cb){
        if(window.YT&&typeof window.YT.Player==='function'){cb(true);return;}
        if(!apiScript){
            apiScript=q('script[src="https://www.youtube.com/iframe_api"]');
            if(!apiScript){apiScript=el('script');apiScript.src='https://www.youtube.com/iframe_api';apiScript.async=true;document.head.appendChild(apiScript);}
        }
        var count=0;
        function check(){
            if(token!==generation)return;
            if(window.YT&&typeof window.YT.Player==='function')return cb(true);
            if(++count>=40)return cb(false);
            apiTimer=setTimeout(check,200);
        }check();
    }
    function useTVBridge(){
        try{return location.protocol==='file:'||!!(L.Platform&&L.Platform.is&&L.Platform.is('webos'));}catch(e){return false;}
    }
    function startTVBridge(v,token){
        if(!stage||token!==generation)return;
        // Use the same official HTTPS YouTube bridge as Lampa's native webOS player.
        // This avoids requiring an HTTP referrer from the packaged file:// app.
        var origin='https://yumata.github.io', bridgeId='cinema-lg-'+Math.random().toString(36).slice(2), frame=el('iframe','cinema-lg-TV-frame',stage), destroyed=false;
        var sound=flag('sound',true),loopPending=false,playingSignal=false;
        frame.setAttribute('tabindex','-1');frame.setAttribute('title','Офіційний трейлер YouTube');
        frame.setAttribute('allow','autoplay; encrypted-media; picture-in-picture');frame.setAttribute('frameborder','0');
        stage.classList.add('cinema-lg-loading');
        function post(type,data){try{if(!destroyed&&frame.contentWindow)frame.contentWindow.postMessage({bridgeId:bridgeId,type:type,data:data||{}},origin);}catch(e){}}
        function receive(e){
            if(destroyed||token!==generation||e.origin!==origin||e.source!==frame.contentWindow||!e.data||e.data.bridgeId!==bridgeId)return;
            var m=e.data, st=m.data&&m.data.state;
            if(m.type==='ready'){post('setVolume',{volume:sound?100:0});post('play');}
            if(m.type==='stateChange'&&st===1){playingSignal=true;loopPending=false;
                // Give the decoder its first frame; time messages can reveal sooner.
                clearTimeout(revealTimer);revealTimer=setTimeout(function(){if(playingSignal)revealTrailer(token);},350);
            }
            if(m.type==='time'&&m.data&&m.data.playerState===1&&Number(m.data.currentTime)>0.04&&(!loopPending||Number(m.data.currentTime)<2)){
                playingSignal=true;loopPending=false;revealTrailer(token);
            }
            if(m.type==='stateChange'&&st===0&&!loopPending){
                playingSignal=false;if(!waitForLoop(token))return;
                loopPending=true;post('seekTo',{time:0});post('play');
            }
            if(m.type==='stateChange'&&st===3&&!stage.classList.contains('cinema-lg-playing')){playingSignal=false;clearTimeout(revealTimer);revealTimer=null;}
            if(m.type==='error')stopPreview('Трейлер недоступний — відкрий штатні трейлери');
        }
        window.addEventListener('message',receive);
        player={destroy:function(){if(destroyed)return;post('destroy');destroyed=true;window.removeEventListener('message',receive);if(frame.parentNode)frame.parentNode.removeChild(frame);}};
        frame.src=origin+'/lampa/youtube.html?bridgeId='+encodeURIComponent(bridgeId)+'&videoId='+encodeURIComponent(v.key)+'&autoplay=1&controls=1&mute='+(sound?'0':'1')+'&start=0';
    }
    function schedule(){
        if(attempted||delayTimer||limitTimer||player||!stage||!status||!live()||!current||!contentActive()||!flag('trailers',true)||!permitted())return;
        attempted=true;
        warmTrailerConnection();
        if(!keyOf(current)){status.textContent='Трейлер — у картці фільму';return;}
        var token=generation, d=current;
        status.textContent='Завантаження трейлера…';
        delayTimer=setTimeout(function(){
            delayTimer=null;
            if(token!==generation||!live()||!contentActive())return;
            limitTimer=setTimeout(function(){if(token===generation)stopPreview('Трейлер недоступний — відкрий картку');},15000);
            getTrailer(d,function(v){
                if(token!==generation||!live()||!contentActive())return;
                if(!v)return stopPreview('Офіційного трейлера немає');
                if(useTVBridge()){startTVBridge(v,token);return;}
                loadYT(token,function(ok){
                    if(token!==generation||!live()||!contentActive())return;
                    if(!ok)return stopPreview('Трейлер недоступний — відкрий картку');
                    if(!stage)return;
                    stage.classList.add('cinema-lg-loading');
                    var holder=el('div','cinema-lg-player-host',stage),loopPending=false,playingSignal=false;
                    var vars={autoplay:1,mute:flag('sound',true)?0:1,controls:1,playsinline:1,rel:0};
                    if(/^https?:$/.test(location.protocol))vars.origin=location.origin;
                    try{
                        player=new window.YT.Player(holder,{videoId:v.key,width:'100%',height:'100%',playerVars:vars,events:{
                            onReady:function(e){
                                if(token!==generation){try{e.target.destroy();}catch(x){}return;}
                                var frame=e.target.getIframe();if(frame){frame.setAttribute('tabindex','-1');frame.setAttribute('allow','autoplay; encrypted-media; picture-in-picture');}
                                try{if(flag('sound',true)){e.target.unMute();e.target.setVolume(100);}else e.target.mute();e.target.playVideo();}catch(x){}
                            },
                            onStateChange:function(e){
                                if(token!==generation)return;
                                if(e.data===1){
                                    loopPending=false;playingSignal=true;clearTimeout(revealTimer);
                                    revealTimer=setTimeout(function(){if(playingSignal)revealTrailer(token);},180);
                                }
                                if(e.data===3&&!stage.classList.contains('cinema-lg-playing')){playingSignal=false;clearTimeout(revealTimer);revealTimer=null;}
                                if(e.data===0&&!loopPending){
                                    playingSignal=false;if(!waitForLoop(token))return;
                                    loopPending=true;
                                    try{if(e.target.seekTo)e.target.seekTo(0,true);else if(e.target.loadVideoById)e.target.loadVideoById(v.key,0);e.target.playVideo();}catch(x){stopPreview('Не вдалося повторити трейлер');}
                                }
                            },
                            onError:function(){if(token===generation)stopPreview('Відтворення недоступне — відкрий картку');},
                            onAutoplayBlocked:function(){if(token===generation)stopPreview('Натисни OK → Трейлери (потрібне підтвердження звуку)');}
                        }});
                    }catch(e){stopPreview('Трейлер недоступний — відкрий картку');}
                });
            });
        },200);
    }
    function activeCard(slide){return q('.card.focus',slide)||q('.card',slide);}
    function markMenu(){
        var items=document.querySelectorAll('.menu__item.cinema-lg-current');
        for(var i=0;i<items.length;i++)items[i].classList.remove('cinema-lg-current');
        var a;try{a=L.Activity.active();}catch(e){}
        if(!a)return;
        var type=a.component==='main'?'main':(a.url==='movie'?(Number(a.genres)===16?'cartoon':'movie'):a.url==='tv'?'tv':a.component==='favorite'||a.component==='bookmarks'?'favorite':a.component==='watch_history'?'history':a.component==='feed'?'feed':'');
        if(type){var n=q('.menu__item[data-action="'+type+'"]');if(n)n.classList.add('cinema-lg-current');}
    }
    function refresh(){
        if(!enabled)return;
        markMenu();
        var a;try{a=L.Activity.active();}catch(e){}
        var slide=q('.activity--active');
        if(!a||!slide||!live()){stopPreview();return;}
        if(a.component==='full'){
            if(hero)removeHero();
            refreshFull(slide);return;
        }
        if(!browse[a.component]){removeHero();return;}
        if(fullRecord){stopPreview();fullRecord=null;current=stage=status=null;}
        if(!ensureHero(slide))return;
        var n=activeCard(slide), d=dataOf(n);
        if(controller()!==seasonController&&isTitle(d))updateHero(d,n);ensureSeason();hookSeasonUp();
        // Native portrait posters remain untouched. Only the focused card requests a backdrop.
    }
    function queueRefresh(){clearTimeout(refreshTimer);refreshTimer=setTimeout(refresh,60);}
    function onFocus(e){
        if(!enabled)return;
        var n=cardOf(e.target),d=dataOf(n);
        if(hero&&controller()===seasonController&&hero.contains(e.target))return;
        if(n&&d&&hero&&activeSlide&&activeSlide.contains(n)&&isTitle(d))updateHero(d,n);
        else if(fullRecord&&fullRecord.node.contains(e.target)){/* buttons inside full header retain preview */}
        else if(!n||!d)stopPreview();
    }
    function onToggle(e){
        if(!enabled)return;
        var before=lastController;lastController=e&&e.name||controller();
        if(lastController===seasonController)return;
        if(before===seasonController){stopPreview();attempted=false;current=null;stage=null;focusNode=null;lastKey='';}
        if(!delayTimer&&!limitTimer&&!player&&((before!=='content'&&before!=='items_line'&&before!=='full_start')||(lastController==='full_start'&&before!=='full_start')))attempted=false;
        if(e&&e.name!=='content'&&e.name!=='items_line'&&e.name!=='full_start'){stopPreview();return;}
        if(fullRecord&&e&&e.name==='items_line'){stopPreview();return;}
        hookSeasonUp();queueRefresh();if(current&&!delayTimer&&!player&&contentActive())schedule();
    }
    function onActivity(e){
        if(!enabled)return;
        if(e&&e.type==='start'){
            // Full start can complete synchronously with cached data: decorations remain on the native node.
            removeHero();queueRefresh();
        }else if(e&&(e.type==='destroy'||e.type==='archive')){
            stopPreview();queueRefresh();
            fullRecords=fullRecords.filter(function(r){return document.body.contains(r.node);});
        }
    }
    function addSearch(){
        if(searchItem||q('.menu__item[data-action="search"]')||!L.Search||typeof L.Search.open!=='function'||!L.Menu||typeof L.Menu.addButton!=='function')return;
        try{
            var btn=L.Menu.addButton('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/></svg>','Пошук',function(){stopPreview();L.Search.open();});
            searchItem=btn&&btn[0];
            if(searchItem){searchItem.classList.add('cinema-lg-search');var parent=searchItem.parentNode;if(parent)parent.insertBefore(searchItem,parent.firstChild);}
        }catch(e){}
    }
    function apply(){
        enabled=flag('theme',true);
        root.classList.toggle('cinema-lg',enabled);
        if(enabled){
            if(menuBefore===undefined){menuBefore=L.Storage.get(ns+'previous_menu',null);if(menuBefore===null){menuBefore=L.Storage.get('menu_always',false);L.Storage.set(ns+'previous_menu',menuBefore);}}
            if(!L.Storage.get('menu_always',false))L.Storage.set('menu_always',true);
            root.classList.add('menu--always');
            if(episodesBefore===undefined){episodesBefore=L.Storage.get(ns+'previous_episodes',null);if(episodesBefore===null){episodesBefore=L.Storage.get('card_episodes',true);L.Storage.set(ns+'previous_episodes',episodesBefore);}}
            if(L.Storage.get('card_episodes',true)!==false)L.Storage.set('card_episodes',false);
            addSearch();
            var left=q('.wrap__left');if(left)left.classList.remove('wrap__left--hidden');
            queueRefresh();
        }else{
            removeHero();cleanFull();
            if(episodesBefore!==undefined&&episodesBefore!==null)L.Storage.set('card_episodes',episodesBefore);
            if(searchItem&&searchItem.parentNode)searchItem.parentNode.removeChild(searchItem);searchItem=null;
            if(menuBefore!==undefined&&menuBefore!==null){L.Storage.set('menu_always',menuBefore);root.classList.toggle('menu--always',menuBefore===true||menuBefore==='true');}
        }
    }
    function settings(){
        if(!L.SettingsApi)return;
        L.SettingsApi.addComponent({component:'cinema_lg',name:'Cinema LG',icon:'<svg viewBox="0 0 24 24" width="24" height="24"><rect x="2" y="4" width="20" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 21h8M10 8l6 3-6 3z" fill="currentColor" stroke="currentColor"/></svg>'});
        [['theme','Кінотеатральний інтерфейс','Постійне бокове меню та великий банер',true],['trailers','Автоматичні трейлери','Офіційні YouTube-трейлери після паузи на картці',true],['sound','Звук трейлерів','Звук одразу, якщо дозволяє телевізор',true],['season','Сезонний банер','Різдво, Новий рік, Halloween і пори року',true]].forEach(function(v){
            L.SettingsApi.addParam({component:'cinema_lg',param:{name:ns+v[0],type:'trigger',default:v[3]},field:{name:v[1],description:v[2]}});
        });
    }
    function init(){
        if(started)return;started=true;root=document.body;
        style=el('style');style.id='cinema-lg-style';style.textContent=CSS;document.head.appendChild(style);
        settings();installSeasonController();seasonTick=setInterval(seasonHeartbeat,3000);
        document.addEventListener('hover:focus',onFocus,true);
        document.addEventListener('visibilitychange',function(){if(document.hidden)stopPreview();else{attempted=false;queueRefresh();}});
        window.addEventListener('pagehide',function(){stopPreview();});
        if(L.Listener){L.Listener.follow('activity',onActivity);L.Listener.follow('full',onFull);L.Listener.follow('resize_end',queueRefresh);}
        if(L.Controller&&L.Controller.listener)L.Controller.listener.follow('toggle',onToggle);
        if(L.Player&&L.Player.listener){
            L.Player.listener.follow('create',function(){stopPreview();});
            L.Player.listener.follow('start',function(){playerState=true;stopPreview();});
            L.Player.listener.follow('destroy',function(){playerState=false;attempted=false;queueRefresh();});
        }
        if(L.Storage&&L.Storage.listener)L.Storage.listener.follow('change',function(e){if(e.name===ns+'theme')apply();else if(e.name===ns+'season'){stopPreview();removeHero();queueRefresh();}else if(e.name===ns+'trailers'||e.name===ns+'sound'){stopPreview();attempted=false;schedule();}});
        
        if(window.MutationObserver){observer=new MutationObserver(function(records){
            if(!enabled)return;
            for(var i=0;i<records.length;i++){var t=records[i].target;if(t===stage||stage&&stage.contains(t)||hero&&hero.contains(t)||fullRecord&&fullRecord.node.contains(t))continue;
                if(!hero||!hero.parentNode){queueRefresh();break;}
                if(activeSlide&&activeSlide.contains(t)){break;}
            }
        });observer.observe(root,{subtree:true,childList:true});}
        apply();
    }
    var CSS=[
        'body.cinema-lg{background:#141414;color:#fff;font-family:Arial,Helvetica,sans-serif;}',
        'body.cinema-lg .background{opacity:0!important;pointer-events:none;}',
        'body.cinema-lg .wrap__left{visibility:visible!important;background:#101010;z-index:20;}',
        'body.cinema-lg:not(.menu--open) .wrap__left{width:5em!important;margin-left:0!important;transform:none!important;}',
        'body.cinema-lg:not(.menu--open) .wrap__left .menu__text{display:none!important;}',
        'body.cinema-lg.menu--open .wrap__left{margin-left:0!important;width:5em!important;transform:none!important;}',
        'body.cinema-lg.menu--open .wrap__left>.scroll{width:15em!important;background:#101010;box-shadow:15px 0 25px #0008;}',
        'body.cinema-lg.menu--open .wrap__left .menu__text{display:block!important;}',
        'body.cinema-lg .menu__list{padding:0 .5em!important;}',
        'body.cinema-lg .menu__item{height:3.05em;padding:.65em 1em!important;border-radius:.18em!important;background:transparent;color:#ccc;box-sizing:border-box;}',
        'body.cinema-lg .menu__ico{height:1.4em;width:1.4em;margin-right:1.15em;}',
        'body.cinema-lg .menu__text{color:#e7e7e7;font-size:1.12em;font-weight:600;white-space:nowrap;line-height:1.3;margin:0;}',
        'body.cinema-lg .menu__item.cinema-lg-current:before{content:"";position:absolute;left:0;top:22%;bottom:22%;width:.15em;background:#e50914;border-radius:.06em;}',
        'body.cinema-lg .menu__item.focus,body.cinema-lg .menu__item.hover{color:#fff!important;background:#323232!important;}',
        'body.cinema-lg .menu__item.focus .menu__text{color:white;}',
        'body.cinema-lg .menu__item.focus svg [stroke]{stroke:#fff!important;}body.cinema-lg .menu__item.focus svg [fill]:not([fill="none"]){fill:#fff!important;}',
        'body.cinema-lg .head{background:#101010!important;box-shadow:none!important;}',
        'body.cinema-lg .card__img,body.cinema-lg .card__view{border-radius:.23em!important;}',
        'body.cinema-lg .card .card-watched,body.cinema-lg .card .card__view .time-line,body.cinema-lg .card .card__marker--viewed,body.cinema-lg .card .card__marker--continued,body.cinema-lg .card .card__marker--look,body.cinema-lg .card .card__icon.icon--history{display:none!important;}',
        'body.cinema-lg .cinema-lg-expanded .card__icons,body.cinema-lg .cinema-lg-expanded .card__marker{display:none!important;}',
        '.cinema-lg-cover{display:none;}',
        'body.cinema-lg .cinema-lg-browse .items-line .card:not(.card--wide):not(.card--collection){width:8.6em!important;}',
        'body.cinema-lg .cinema-lg-browse .items-line .card.cinema-lg-expanded:not(.card--wide):not(.card--collection){width:23em!important;}',
        'body.cinema-lg .cinema-lg-browse .items-line .card:not(.card--wide):not(.card--collection) .card__view{padding-bottom:150%!important;margin-bottom:.46em;}',
        'body.cinema-lg .cinema-lg-browse .items-line .card.cinema-lg-expanded:not(.card--wide):not(.card--collection) .card__view{padding-bottom:56.25%!important;}',
        'body.cinema-lg .cinema-lg-browse .items-line .card:not(.card--wide):not(.card--collection) .card__img{object-fit:cover;background:#242424;}',
        'body.cinema-lg .cinema-lg-browse .items-line .card .cinema-lg-cover{display:block;position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;border-radius:.23em;}',
        'body.cinema-lg .cinema-lg-browse .items-line .card.cinema-lg-cover-ready .card__img{visibility:hidden;}',
        'body.cinema-lg .card__title{font-size:1.04em;line-height:1.28;font-weight:600;-webkit-line-clamp:2;color:#e7e7e7;}',
        'body.cinema-lg .card__age{color:#b0b0b0;font-size:.86em;}',
        'body.cinema-lg .card.focus .card__view:after{top:-.13em;left:-.13em;right:-.13em;bottom:-.13em;border:.13em solid #fff;border-radius:.3em;}',
        'body.cinema-lg .card.focus{z-index:2;}',
        'body.cinema-lg .items-line__title{font-weight:700;letter-spacing:.012em;}',
        'body.cinema-lg .cinema-lg-browse .cinema-lg-viewport{height:calc(100vh - 4em - 32vh)!important;min-height:29vh;mask-image:none!important;overflow:hidden;}',
        'body.cinema-lg .cinema-lg-browse .cinema-lg-viewport>.scroll__content{padding-top:.4em!important;}',
        'body.cinema-lg .cinema-lg-hero{height:32vh;min-height:9em;position:relative;background:#141414;overflow:hidden;box-sizing:border-box;isolation:isolate;}',
        'body.cinema-lg .cinema-lg-art{position:absolute;top:0;right:0;bottom:0;left:24%;background-position:center 35%;background-size:cover;background-repeat:no-repeat;}',
        'body.cinema-lg .cinema-lg-hero:after{content:"";position:absolute;top:0;right:0;bottom:0;left:0;background:linear-gradient(90deg,#141414 0%,#141414 22%,rgba(20,20,20,.97) 30%,rgba(20,20,20,.65) 48%,rgba(20,20,20,0) 74%),linear-gradient(0deg,#141414 0%,rgba(20,20,20,0) 38%);pointer-events:none;}',
        'body.cinema-lg .cinema-lg-copy{position:absolute;z-index:2;left:2em;top:1em;width:42%;bottom:1em;display:flex;flex-direction:column;justify-content:center;pointer-events:none;}',
        'body.cinema-lg .cinema-lg-eyebrow{font-size:.72em;letter-spacing:.16em;color:#efefef;font-weight:bold;margin-bottom:.6em;}',
        'body.cinema-lg .cinema-lg-title{font-size:2.32em;line-height:1.12;margin:0 0 .27em;font-weight:800;text-shadow:0 2px 6px #000b;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;}',
        'body.cinema-lg .cinema-lg-meta{color:#b2df9e;font-size:1em;font-weight:bold;margin-bottom:.6em;}',
        'body.cinema-lg .cinema-lg-desc{color:#eee;font-size:.96em;line-height:1.42;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;max-height:4.3em;}',
        'body.cinema-lg .cinema-lg-status{font-size:.73em;color:#adb0b5;line-height:1.3;margin-top:.75em;}',
        'body.cinema-lg .cinema-lg-stage{position:absolute;z-index:3;right:1em;top:3%;bottom:3%;width:52%;display:none;background:#101010;border-radius:.2em;overflow:hidden;pointer-events:none;}',
        'body.cinema-lg .cinema-lg-stage.cinema-lg-playing{display:block;opacity:1!important;transition:opacity .16s linear;}',
        'body.cinema-lg .cinema-lg-stage iframe,body.cinema-lg .cinema-lg-player-host{width:100%;height:100%;border:0;}',
        'body.cinema-lg .cinema-lg-stage.cinema-lg-loading{display:block;opacity:0;background:transparent;transition:none;}',
        'body.cinema-lg .cinema-lg-hero>.cinema-lg-stage{right:0;top:0;bottom:0;width:61%;border-radius:0;background:transparent; -webkit-mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.45) 9%,#000 23%,#000 100%);mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.45) 9%,#000 23%,#000 100%);}',
        'body.cinema-lg .cinema-lg-hero>.cinema-lg-stage:after{content:"";position:absolute;left:0;right:0;bottom:0;height:6%;background:linear-gradient(to top,#141414,rgba(20,20,20,0));pointer-events:none;}',
        'body.cinema-lg .cinema-lg-full-art>.cinema-lg-stage{-webkit-mask-image:linear-gradient(to right,transparent 0%,#000 10%,#000 100%);mask-image:linear-gradient(to right,transparent 0%,#000 10%,#000 100%);}',
        '.cinema-lg-season-controls{display:none;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-season-controls{display:flex;align-items:center;gap:.45em;margin-top:.5em;pointer-events:auto;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-season-action{background:#eee;color:#181818;padding:.35em .65em;border-radius:.18em;font-size:.8em;font-weight:bold;white-space:nowrap;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-season-action{display:flex;align-items:center;gap:.25em;}body.cinema-lg .cinema-lg-season .cinema-lg-season-action svg{width:.9em;height:.9em;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-season-action.focus{outline:.12em solid #fff;outline-offset:.12em;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-season-arrow{font-size:1.2em;width:.8em;text-align:center;color:white;cursor:pointer;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-season-count{font-size:.76em;font-weight:bold;white-space:nowrap;color:#eee;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-season-tip{font-size:.65em;color:#aaa;white-space:nowrap;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-title{font-size:1.95em;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-desc{-webkit-line-clamp:2;max-height:2.85em;}',
        'body.cinema-lg .cinema-lg-season .cinema-lg-copy{justify-content:center;}',
        'body.cinema-lg .cinema-lg-browse.cinema-lg-row-mode .cinema-lg-hero{display:none;}',
        'body.cinema-lg .cinema-lg-browse.cinema-lg-row-mode .cinema-lg-viewport{height:calc(100vh - 4em)!important;}',
        'body.cinema-lg .cinema-lg-browse.cinema-lg-row-mode .items-line .card:not(.card--wide):not(.card--collection){width:10.6em!important;}',
        'body.cinema-lg .cinema-lg-browse.cinema-lg-row-mode .items-line .card.cinema-lg-expanded:not(.card--wide):not(.card--collection){width:28.3em!important;}',
        'body.cinema-lg .cinema-lg-inline-art{position:absolute;top:0;left:0;right:0;bottom:0;background-size:cover;background-position:center;border-radius:.23em;overflow:hidden;z-index:0;}',
        'body.cinema-lg .cinema-lg-expanded .card__img{visibility:visible!important;}',
        'body.cinema-lg .cinema-lg-expanded .card__title{font-size:1.08em;}',
        'body.cinema-lg .cinema-lg-expanded .card__age{display:none;}',
        'body.cinema-lg .cinema-lg-inline-meta{color:#d2e8c6;font-size:.82em;font-weight:700;margin:.35em 0;}',
        'body.cinema-lg .cinema-lg-inline-desc{font-size:.86em;line-height:1.32;color:#ddd;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-height:2.64em;}',
        'body.cinema-lg .cinema-lg-inline-status{font-size:.72em;color:#a5a5a5;margin-top:.28em;}',
        'body.cinema-lg .cinema-lg-stage.cinema-lg-inline-stage,body.cinema-lg .cinema-lg-stage.cinema-lg-full-stage{top:0!important;left:0!important;right:0!important;bottom:0!important;width:100%!important;height:100%!important;border-radius:0!important;}',
        'body:not(.cinema-lg) .cinema-lg-full-art,body:not(.cinema-lg) .cinema-lg-full-desc,body:not(.cinema-lg) .cinema-lg-full-status,body:not(.cinema-lg) .cinema-lg-native-trailer{display:none!important;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__body{flex-direction:row-reverse;align-items:center;gap:1.5em;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__left{display:block!important;width:48%!important;margin-right:0!important;min-width:0;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__right{width:48%;min-width:0;flex-grow:1;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__poster{padding-bottom:56.25%!important;border-radius:.23em!important;overflow:hidden;background:#181818;}',
        'body.cinema-lg .cinema-lg-full-art{position:absolute;top:0;left:0;right:0;bottom:0;background-size:cover;background-position:center;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__title{font-size:2.65em!important;line-height:1.08!important;-webkit-line-clamp:2!important;margin:.15em 0 .3em!important;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__tagline{font-size:1.05em;margin-bottom:.6em;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__rate-line{margin-bottom:.65em!important;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__details{font-size:.92em;margin-bottom:.45em!important;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__reactions{min-height:0;margin-bottom:.2em;font-size:.75em;}',
        'body.cinema-lg .cinema-lg-full-desc{font-size:.96em;line-height:1.4;margin:.5em 0 .8em;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;}',
        'body.cinema-lg .cinema-lg-full-status{font-size:.73em;margin-top:.55em;color:#b7b7b7;}',
        'body.cinema-lg .cinema-lg-full-start{padding:.5em 2em 1.8em!important;}',
        'body.cinema-lg .cinema-lg-full-start .full-start__button{border-radius:.18em!important;background:#393939;color:white;}',
        'body.cinema-lg .cinema-lg-full-start .full-start__button.focus{background:white;color:#111;}',
        'body.cinema-lg .cinema-lg-full-start .button--play span,body.cinema-lg .cinema-lg-full-start .cinema-lg-native-trailer span{display:block!important;}',
        'body.cinema-lg .cinema-lg-full-start .full-start-new__buttons{flex-wrap:wrap;}',
        'body.cinema-lg .full-person__photo{border-radius:50%!important;width:5.2em;height:5.2em;background:#292929;}',
        'body.cinema-lg .full-person__name{font-size:1.17em;}body.cinema-lg .full-person__role{font-size:.88em;}',
        'body.cinema-lg .full-start__title{font-size:2.5em;line-height:1.13;font-weight:800;}',
        'body.cinema-lg .full-start__text,body.cinema-lg .full-descr{line-height:1.45;}'
    ].join('\n');
    if(window.appready)init();else if(L.Listener)L.Listener.follow('app',function(e){if(e.type==='ready')init();});
})();
