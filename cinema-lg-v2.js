/*! Cinema LG for Lampa 2.0 beta | Independent television theme | ES5 */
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
    function contentActive(){var name=controller();if(V2.opened&&name===V2.name)return true;return fullRecord?name==='full_start'||name==='content':(!name||name==='content'||name==='items_line'||name===seasonController);}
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
                if(classic.length+fresh.length>=8)return finish();
                queryTMDB('discover/movie?with_keywords='+encodeURIComponent(keywordIds.join('|'))+'&include_adult=false&sort_by=popularity.desc',function(extra){
                    var seen={};classic.concat(fresh).forEach(function(m){seen[m.id]=1;});(extra&&extra.results||[]).forEach(function(m){if(fresh.length<8&&seasonalMovie(m)&&!seen[m.id]){seen[m.id]=1;fresh.push(trimMovie(m,'Сезонна добірка'));}});finish();
                });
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
            done(result.slice(0,8),keywordIds);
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
            left:function(){changeSeason(-1);},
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
        if(nativeTrailer&&!nativeButtons.contains(nativeTrailer)){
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
        v2fullButtons(rec,text,nativeButtons);
        var chosen=selectTrailer(e.data.videos&&e.data.videos.results);
        var k=keyOf(d);if(k&&chosen){cache[k]=chosen;keys.push(k);if(keys.length>40)delete cache[keys.shift()];}
    }
    function refreshFull(slide){
        var n=q('.cinema-lg-full-start',slide),rec=n&&n.cinemaLGFull;
        if(!rec){root.classList.remove('cinema-lg-v2-full');if(fullRecord){stopPreview();fullRecord=null;stage=status=current=null;}return;}root.classList.add('cinema-lg-v2-full');
        if(fullRecord!==rec){stopPreview();removeInline();fullRecord=rec;attempted=false;current=rec.movie;stage=rec.stage;status=rec.status;focusNode=null;lastKey='';}
        if(contentActive())schedule();
    }
    function cleanFull(){
        for(var i=0;i<fullRecords.length;i++){
            var r=fullRecords[i];
            [r.previewArt,r.desc,r.status,r.button].concat(r.v2extras||[]).forEach(function(n){if(n&&n.parentNode)n.parentNode.removeChild(n);});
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
        if(a.component==='main'&&v2refresh(a,slide))return;
        if(a.component!=='full')root.classList.remove('cinema-lg-v2-full');
        if(V2.opened&&!(a.component==='full'&&V2.fullPicker))v2hide(false);
        if(a.component==='full'&&V2.fullPicker)return;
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
        if(!enabled||V2.opened)return;
        var n=cardOf(e.target),d=dataOf(n);
        if(hero&&controller()===seasonController&&hero.contains(e.target))return;
        if(n&&d&&hero&&activeSlide&&activeSlide.contains(n)&&isTitle(d))updateHero(d,n);
        else if(fullRecord&&fullRecord.node.contains(e.target)){/* buttons inside full header retain preview */}
        else if(!n||!d)stopPreview();
    }
    function onToggle(e){
        if(!enabled)return;
        var before=lastController;lastController=e&&e.name||controller();
        if(lastController===V2.name)return;
        if(V2.opened&&before===V2.name){stopPreview();if(lastController==='menu'||lastController==='head')v2hide(false);return;}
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
            if(V2.opened&&!V2.fullPicker)v2hide(false);removeHero();queueRefresh();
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
            v2hide(true);root.classList.remove('cinema-lg-v2-full');removeHero();cleanFull();
            if(episodesBefore!==undefined&&episodesBefore!==null)L.Storage.set('card_episodes',episodesBefore);
            if(searchItem&&searchItem.parentNode)searchItem.parentNode.removeChild(searchItem);searchItem=null;
            if(menuBefore!==undefined&&menuBefore!==null){L.Storage.set('menu_always',menuBefore);root.classList.toggle('menu--always',menuBefore===true||menuBefore==='true');}
        }
    }
    /* v2 TV UI. All metadata through existing Lampa TMDB adapter; native movie
       playback/activity is retained. Only the focused title receives trailer. */
    var V2={name:'cinema_lg_v2',node:null,nav:null,view:'home',zone:'hero',heroAction:0,row:0,col:0,navIndex:0,page:1,total:1,rows:[],data:[],gridPath:'',gridTitle:'',gridKind:'',stack:[],request:0,seasonPending:false,keywords:[],seasonKey:'',profile:'default',keyboard:null,opened:false,context:null,returnFull:null,active:null,loading:false,cache:{},q:[],busy:0};
    var V2_OSCAR=[['Anora',2024,2025],['Oppenheimer',2023,2024],['Everything Everywhere All at Once',2022,2023],['Parasite',2019,2020]];
    function v2text(n,t){n.textContent=t||'';return n;}
    function v2btn(p,label,fn,cls){var b=v2text(el('div','v2-btn '+(cls||''),p),label);b.setAttribute('role','button');b.addEventListener('click',fn);b.v2action=fn;return b;}
    function v2clear(n){while(n&&n.firstChild)n.removeChild(n.firstChild);}
    function v2year(d){return String(d.release_date||d.first_air_date||'').slice(0,4);}
    function v2meta(d){return [v2year(d),method(d)==='tv'?'Серіал':'Фільм',Number(d.vote_average)>0?'★ '+Number(d.vote_average).toFixed(1):''].filter(Boolean).join(' · ');}
    function v2list(items,kind){var seen={},arr=[];if(!Array.isArray(items))return arr;items.forEach(function(d){if(!d||!d.id||!isTitle(d)||d.adult)return;try{if(L.Api.sources.tmdb.isAdult&&L.Api.sources.tmdb.isAdult(d))return;}catch(x){}if(!d.media_type)d.media_type=kind||method(d);if(!d.source)d.source='tmdb';var k=keyOf(d);if(k&&!seen[k]){seen[k]=1;arr.push(d);}});return arr;}
    function v2url(d,poster){try{if(poster&&d.poster_path)return safeUrl(L.Api.sources.tmdb.img(d.poster_path,'w342'));}catch(x){}return safeUrl(image(d,poster?'w342':'w1280'));}
    function v2image(n,d,poster){var u=v2url(d,poster);if(u)n.style.backgroundImage='url('+JSON.stringify(u)+')';}
    function v2request(path,page,done){
        var lang='uk';try{lang=(L.Storage.field&&L.Storage.field('tmdb_lang'))||'uk';}catch(x){}var k=path+'|'+page+'|'+String(lang),c=V2.cache[k];
        if(c&&Date.now()-c.time<180000){done(c.data);return;}
        V2.q.push(function(next){var fin=false,t=setTimeout(function(){finish(null);},10000);function finish(d){if(fin)return;fin=true;clearTimeout(t);if(d&&Array.isArray(d.results)){if(Object.keys(V2.cache).length>=32)delete V2.cache[Object.keys(V2.cache)[0]];V2.cache[k]={time:Date.now(),data:d};}try{done(d);}finally{next();}}
            try{L.Api.sources.tmdb.get(path,{page:page},finish,function(){finish(null);});}catch(e){finish(null);}
        });v2pump();
    }
    function v2pump(){while(V2.busy<2&&V2.q.length){V2.busy++;V2.q.shift()(function(){V2.busy--;v2pump();});}}
    function v2folderStore(){var d=field('v2_profiles',null);if(!d||!Array.isArray(d.profiles)||!d.profiles.length)d={selected:'default',profiles:[{id:'default',name:'Мій профіль',folders:[],reactions:{}}]};return d;}
    function v2profile(d){d=d||v2folderStore();for(var i=0;i<d.profiles.length;i++)if(d.profiles[i].id===d.selected)return d.profiles[i];return d.profiles[0];}
    function v2save(d){try{L.Storage.set(ns+'v2_profiles',d);}catch(e){v2notice('Не вдалося зберегти на телевізорі');}}
    function v2notice(s){if(V2.node){var n=q('.v2-notice',V2.node);if(n)n.parentNode.removeChild(n);n=v2text(el('div','v2-notice',V2.node),s);setTimeout(function(){if(n.parentNode)n.parentNode.removeChild(n);},2300);}}
    function v2open(d){if(!d)return;if(V2.fullPicker){V2.fullPicker=false;V2.folderMovie=null;}V2.returnFull={view:V2.view,zone:V2.zone,heroAction:V2.heroAction,row:V2.row,col:V2.col,seasonIndex:seasonIndex};stopPreview();v2hide(false);try{if(L.Router&&L.Router.call)L.Router.call('full',d);else L.Activity.push({component:'full',id:d.tmdb_id||d.id,method:method(d),source:d.source||'tmdb',card:d,title:d.title||d.name});}catch(x){v2show();v2notice('Не вдалося відкрити картку');}}
    function v2native(actions){var n=null,i;for(i=0;i<actions.length&&!n;i++)n=q('.menu__item[data-action="'+actions[i]+'"]');stopPreview();if(!n){v2notice('Ця функція доступна у штатному меню Lampa');try{L.Controller.toggle('menu');}catch(x){}return;}v2hide(false);try{var e=document.createEvent('Event');e.initEvent('hover:enter',false,true);n.dispatchEvent(e);}catch(x){v2show();}}
    function v2show(){if(!V2.node)return;V2.opened=true;V2.node.style.display='';V2.nav.style.display='';root.classList.add('cinema-lg-v2-active');}
    function v2hide(reset){stopPreview();if(V2.node)V2.node.style.display='none';if(V2.nav)V2.nav.style.display='none';root.classList.remove('cinema-lg-v2-active');V2.opened=false;if(reset)V2.returnFull=null;}
    function v2catalogTabs(){
        return [['home','Головна'],['movie','Фільми'],['tv','Серіали'],['animation_movie','Мультфільми'],['animation_tv','Мультсеріали']];
    }
    function v2nav(){
        if(V2.nav)return;
        V2.nav=el('header','v2-nav',root);
        var brand=el('div','v2-brand',V2.nav);v2text(el('span','v2-mark',brand),'C');v2text(el('span','',brand),'CINEMA LG');
        var center=el('div','v2-tabs',V2.nav);
        v2catalogTabs().forEach(function(t){var b=v2btn(center,t[1],function(){v2tab(t[0]);});b.setAttribute('data-v2-tab',t[0]);});
        var right=el('div','v2-nav-right',V2.nav);
        v2btn(right,'⌕ Пошук',function(){stopPreview();try{if(L.Search&&L.Search.open){L.Search.open();return;}}catch(e){}v2native(['search']);});
        v2btn(right,'◷ Історія',function(){v2native(['history','watch_history']);});
        v2btn(right,'▣ Папки',function(){v2folders();});
        v2btn(right,'● Профіль',function(){v2profiles();});
    }
    function v2setFocus(n){
        if(!n)return;
        var old=document.querySelectorAll('.v2-focus');for(var i=0;i<old.length;i++)old[i].classList.remove('v2-focus');
        n.classList.add('v2-focus');V2.focus=n;
    }
    function v2setNav(){V2.zone='nav';stopPreview();var b=V2.nav.querySelectorAll('.v2-btn');V2.navIndex=Math.max(0,Math.min(V2.navIndex,b.length-1));v2setFocus(b[V2.navIndex]);}
    function v2activeTabs(){
        if(!V2.nav)return;var b=V2.nav.querySelectorAll('[data-v2-tab]');for(var i=0;i<b.length;i++)b[i].classList.toggle('v2-selected',b[i].getAttribute('data-v2-tab')===(V2.view==='grid'?V2.selectedTab:V2.view));
    }
    function v2heroPaint(){
        if(V2.zone!=='hero'||V2.view!=='home'||!V2.opened)return;
        var panel=q('.v2-hero',V2.node);if(!panel)return;
        var d=seasonList.length?seasonList[seasonIndex%seasonList.length]:null;
        if(!d&&V2.rows[0]&&V2.rows[0].items.length)d=V2.rows[0].items[0];
        stopPreview();v2clear(panel);v2image(panel,d||{},false);
        var shade=el('div','v2-shade',panel),copy=el('div','v2-hero-copy',panel);
        v2text(el('div','v2-eyebrow',copy),seasonFor(dateKyiv()).label);
        v2text(el('h1','',copy),d?(d.title||d.name):'Сезонні фільми');
        v2text(el('div','v2-meta',copy),d?v2meta(d):'Завантаження добірки…');
        v2text(el('p','v2-desc',copy),d?d.overview:'');
        var acts=el('div','v2-hero-actions',copy);
        var open=v2btn(acts,'▶ Відкрити',function(){v2open(d);},'v2-white');
        var more=v2btn(acts,'▣ Більше сезонних фільмів',function(){v2seasonGrid();},'v2-more-season');
        var hint=v2text(el('small','v2-hint',copy),'← → фільми   ↑ «Більше» / меню   ↓ до добірок   OK відкрити');
        var counter=el('div','v2-counter',panel);
        v2btn(counter,'‹',function(){v2cycle(-1);});
        var count=el('span','v2-count',counter);count.textContent=seasonList.length?(seasonIndex+1)+' / '+seasonList.length:'—';
        v2btn(counter,'›',function(){v2cycle(1);});
        v2setFocus(V2.heroAction?more:open);
        if(d&&flag('trailers',true)&&permitted()){
            stage=el('div','cinema-lg-stage v2-hero-stage',panel);status=el('div','v2-trailer-status',copy);current=d;attempted=false;focusNode=null;lastKey='';schedule();
        }
    }
    function v2cycle(dir){if(seasonList.length){seasonIndex=(seasonIndex+dir+seasonList.length)%seasonList.length;v2heroPaint();}}
    function v2loadSeason(){
        var day=dateKyiv(),spec=seasonFor(day),k=dateKey(day)+'|'+spec.id; if(!flag('season',true)||!permitted()){seasonList=[];return;}
        if(V2.seasonKey===k&&(V2.seasonPending||seasonList.length))return;
        V2.seasonKey=k;V2.seasonPending=true;seasonQuery=k;seasonIndex=0;seasonList=[];
        loadSeason(spec,day,k,function(items,keywords){if(V2.seasonKey!==k)return;V2.seasonPending=false;seasonList=items.slice(0,8);V2.keywords=keywords||[];if(V2.opened&&V2.view==='home'&&V2.zone==='hero')v2heroPaint();});
    }
    function v2card(parent,d,fn,rank){
        var n=el('div','v2-card',parent),pic=el('div','v2-poster',n);v2image(pic,d,true);
        if(rank)v2text(el('span','v2-rank',pic),String(rank));
        v2text(el('div','v2-card-title',n),d.title||d.name);v2text(el('div','v2-card-year',n),v2year(d));n.v2data=d;n.v2action=fn;n.addEventListener('click',fn);return n;
    }
    function v2rowDefs(){var day=dateKyiv(),end=dateKey(day),start=(day.y-1)+'-'+pad(day.m)+'-'+pad(day.d===29&&day.m===2?28:day.d);
        return [
          {title:'Нові фільми',path:'discover/movie?include_adult=false&without_genres=16&primary_release_date.gte='+start+'&primary_release_date.lte='+end+'&sort_by=primary_release_date.desc&vote_count.gte=5',kind:'movie',items:[]},
          {title:'ТОП-10 фільмів тижня · TMDB',path:'trending/movie/week',kind:'movie',items:[],rank:true},
          {title:'Фільми — переможці «Оскара»',kind:'oscar',items:[]},
          {title:'Нові серіали',path:'discover/tv?include_adult=false&without_genres=16&first_air_date.gte='+start+'&first_air_date.lte='+end+'&sort_by=first_air_date.desc&vote_count.gte=5',kind:'tv',items:[]},
          {title:'Мультфільми',path:'discover/movie?include_adult=false&with_genres=16&primary_release_date.lte='+end+'&sort_by=popularity.desc',kind:'movie',items:[]},
          {title:'Мультсеріали',path:'discover/tv?include_adult=false&with_genres=16&first_air_date.lte='+end+'&sort_by=popularity.desc',kind:'tv',items:[]}
        ];
    }
    function v2loadRows(){
        if(V2.rows.length)return;
        V2.rows=v2rowDefs();
        V2.rows.forEach(function(r,i){
            if(r.kind==='oscar'){
                var remaining=V2_OSCAR.length,out=[];
                V2_OSCAR.forEach(function(c,j){v2request('search/movie?include_adult=false&query='+encodeURIComponent(c[0])+'&year='+c[1],1,function(d){
                   var x=v2list(d&&d.results,'movie').filter(function(m){return v2year(m)===String(c[1])&&(exactName(m.original_title)===exactName(c[0])||exactName(m.title)===exactName(c[0]));})[0];
                   if(x){x.v2Oscar=c[2];out[j]=x;}if(--remaining===0){r.items=out.filter(Boolean);r.loaded=true;v2rowRefresh(i);}
                });});
            }else v2request(r.path,1,function(d){r.items=v2list(d&&d.results,r.kind).slice(0,r.rank?10:20);r.loaded=true;v2rowRefresh(i);});
        });
    }
    function v2rowRefresh(i){
        if(!V2.opened||V2.view!=='home')return;
        if(V2.zone==='hero'){if(i===0){var peek=q('.v2-peek',V2.node);if(peek)v2peek(peek);if(!seasonList.length&&!player)v2heroPaint();}}
        else if(V2.zone==='rows'&&(i===V2.row||i===V2.row+1))v2drawRows();
    }
    function v2peek(panel){v2clear(panel);var r=V2.rows[0];v2text(el('h2','',panel),r?r.title:'Нові фільми');var list=el('div','v2-row',panel);if(r)r.items.slice(0,7).forEach(function(d){v2card(list,d,function(){V2.row=0;V2.col=r.items.indexOf(d);V2.zone='rows';v2draw();});});}
    function v2drawRows(){
        stopPreview();v2clear(V2.node);V2.zone='rows';var rows=V2.rows;V2.row=Math.max(0,Math.min(V2.row,rows.length-1));
        var r=rows[V2.row],head=el('div','v2-section-head',V2.node);v2text(el('h2','',head),r.title);v2btn(head,'Більше ›',function(){v2rowGrid(r);});v2text(el('small','',head),'↑ до попередньої добірки · ↓ наступна');
        var line=el('div','v2-row v2-row-focus',V2.node);if(!r.items.length){v2text(el('p','v2-empty',line),r.loaded?'Немає доступних метаданих':'Завантаження…');}
        V2.col=Math.max(0,Math.min(V2.col,r.items.length-1));var start=Math.max(0,V2.col-1),end=Math.min(r.items.length,start+7);
        for(var i=start;i<end;i++){(function(i){var d=r.items[i],card=v2card(line,d,function(){if(V2.col!==i){V2.col=i;v2drawRows();}else v2open(d);},r.rank?i+1:0);
            if(i===V2.col){card.classList.add('v2-expanded');var pic=q('.v2-poster',card);v2image(pic,d,false);v2text(el('div','v2-inline-meta',card),v2meta(d));v2text(el('div','v2-inline-desc',card),d.overview||'');status=el('div','v2-trailer-status',card);stage=el('div','cinema-lg-stage v2-inline-stage',pic);current=d;attempted=false;focusNode=null;lastKey='';v2setFocus(card);if(!V2.moreFocus)schedule();}
        })(i);}
        if(r.items.length&&V2.col===r.items.length-1){var next=v2btn(line,'Більше ›',function(){v2rowGrid(r);});if(V2.moreFocus)v2setFocus(next);}
        if(rows[V2.row+1]){var nextrow=rows[V2.row+1],sec=el('div','v2-nextrow',V2.node);v2text(el('h2','',sec),nextrow.title);var nl=el('div','v2-row',sec);
            nextrow.items.slice(0,7).forEach(function(d,j){v2card(nl,d,function(){V2.row++;V2.col=j;v2drawRows();},nextrow.rank?j+1:0);});}
    }
    function v2newGrid(title,path,kind,items){stopPreview();V2.stack.push({view:V2.view,zone:V2.zone,row:V2.row,col:V2.col,heroAction:V2.heroAction,seasonIndex:seasonIndex,page:V2.page,total:V2.total,gridPath:V2.gridPath,gridKind:V2.gridKind,gridTitle:V2.gridTitle,data:V2.data});V2.view='grid';V2.zone='grid';V2.gridTitle=title;V2.gridPath=path;V2.gridKind=kind;V2.page=1;V2.total=1;V2.col=0;V2.data=items||[];v2draw();if(path)v2gridFetch();}
    function v2rowGrid(r){v2newGrid(r.title,r.rank||r.kind==='oscar'?'':r.path,r.kind,r.items||[]);}
    function v2seasonGrid(){
        var spec=seasonFor(dateKyiv());
        if(V2.keywords.length){v2newGrid(spec.label,'discover/movie?include_adult=false&with_keywords='+encodeURIComponent(V2.keywords.join('|'))+'&sort_by=popularity.desc','movie',seasonList.slice());return;}
        v2newGrid(spec.label,'','movie',seasonList.slice());var token=++V2.request,remaining=spec.keywords.length,ids=[];
        spec.keywords.forEach(function(word){v2request('search/keyword?query='+encodeURIComponent(word),1,function(d){(d&&d.results||[]).forEach(function(x){if(String(x.name||'').toLowerCase()===word&&Number(x.id)>0&&ids.indexOf(x.id)<0)ids.push(x.id);});if(--remaining===0&&token===V2.request&&V2.view==='grid'&&ids.length){V2.keywords=ids;V2.gridPath='discover/movie?include_adult=false&with_keywords='+encodeURIComponent(ids.join('|'))+'&sort_by=popularity.desc';v2gridFetch();}});});
    }
    function v2gridFetch(){
        if(!V2.gridPath)return;var token=++V2.request,path=V2.gridPath,page=V2.page;V2.loading=true;v2drawGrid();
        v2request(path,page,function(d){if(token!==V2.request||V2.view!=='grid')return;V2.loading=false;if(d){var raw=d.results||[];if(page===1&&path.indexOf('with_keywords=')>=0)raw=seasonList.concat(raw);V2.data=v2list(raw,V2.gridKind);V2.total=Math.max(1,Math.min(500,Number(d.total_pages)||1));}else V2.data=[];V2.col=0;v2drawGrid();});
    }
    function v2drawGrid(){stopPreview();v2clear(V2.node);v2text(el('div','v2-eyebrow',V2.node),'КАТАЛОГ · TMDB');var head=el('div','v2-section-head',V2.node);v2text(el('h1','',head),V2.gridTitle);v2text(el('span','',head),'Сторінка '+V2.page+' / '+V2.total);
        var grid=el('div','v2-grid',V2.node);if(V2.loading)v2text(el('p','v2-empty',grid),'Завантаження метаданих…');
        else if(!V2.data.length)v2text(el('p','v2-empty',grid),'Немає результатів');V2.col=Math.max(0,Math.min(V2.col,V2.data.length-1));
        // Keep two rows on screen, scroll by window instead of hundreds of nodes.
        var start=Math.floor(V2.col/7)*7;if(start>=7)start-=7;
        for(var i=start;i<Math.min(start+14,V2.data.length);i++){(function(i){var card=v2card(grid,V2.data[i],function(){V2.col=i;v2open(V2.data[i]);});if(i===V2.col)v2setFocus(card);})(i);}
        var foot=el('div','v2-pages',V2.node);v2btn(foot,'‹ Попередня',function(){v2page(-1);});v2text(el('span','',foot),'← → вибір · ↓ наступний ряд · BACK повернутися');v2btn(foot,'Наступна ›',function(){v2page(1);});
    }
    function v2page(step){if(V2.loading||!V2.gridPath)return;var n=V2.page+step;if(n<1||n>V2.total)return;V2.page=n;V2.col=0;v2gridFetch();}
    function v2tab(name){
        if(name==='home'){V2.stack=[];V2.selectedTab='home';V2.view='home';V2.zone='hero';V2.heroAction=0;V2.row=V2.col=0;v2draw();return;}
        var k=name.indexOf('tv')>=0?'tv':'movie',animated=name.indexOf('animation')===0;
        var title=v2catalogTabs().filter(function(t){return t[0]===name;})[0][1];
        v2newGrid(title,'discover/'+k+'?include_adult=false&'+(animated?'with_genres=16':'without_genres=16')+'&sort_by=popularity.desc',k,[]);V2.selectedTab=name;v2activeTabs();
    }
    function v2folderMovies(folder){return (folder.items||[]).filter(isTitle);}
    function v2folders(movie){V2.stack.push({view:V2.view,zone:V2.zone,row:V2.row,col:V2.col,heroAction:V2.heroAction,seasonIndex:seasonIndex,page:V2.page,total:V2.total,gridPath:V2.gridPath,gridKind:V2.gridKind,gridTitle:V2.gridTitle,data:V2.data});V2.view='folders';V2.zone='folders';V2.col=0;V2.folderMovie=movie||null;v2show();v2draw();try{L.Controller.toggle(V2.name);}catch(x){}}
    function v2id(){return String(Date.now())+'-'+String(Math.floor(Math.random()*1000000));}
    function v2folderAdd(movie,folderId){var d=v2folderStore(),profile=v2profile(d),f=null;profile.folders.forEach(function(x){if(x.id===folderId)f=x;});if(!f)return;if(!f.items)f.items=[];var exists=f.items.some(function(x){return keyOf(x)===keyOf(movie);});if(!exists){f.items.push(movie);v2save(d);}v2notice(exists?'Фільм уже в папці':'Додано до папки «'+f.name+'»');}
    function v2drawFolders(){stopPreview();v2clear(V2.node);var d=v2folderStore(),p=v2profile(d),head=el('div','v2-section-head',V2.node);v2text(el('h1','',head),V2.folderMovie?'Додати до папки':'Мої папки');v2text(el('span','',head),p.name);
        var grid=el('div','v2-folders',V2.node),buttons=[];
        p.folders.forEach(function(f){var tile=el('div','v2-folder',grid),art=el('div','v2-folder-mini',tile);v2folderMovies(f).slice(0,3).forEach(function(m){v2image(el('div','v2-mini-poster',art),m,true);});v2text(el('h3','',tile),f.name);v2text(el('p','',tile),v2folderMovies(f).length+' фільмів / серіалів');
            tile.v2action=function(){if(V2.folderMovie){v2folderAdd(V2.folderMovie,f.id);return;}v2newGrid(f.name,'','movie',v2folderMovies(f));};tile.addEventListener('click',tile.v2action);buttons.push(tile);
        });
        buttons.push(v2btn(grid,'＋ Нова папка',function(){v2keyboard('Назва папки',function(name){var data=v2folderStore(),pr=v2profile(data);if(pr.folders.some(function(x){return x.name.toLowerCase()===name.toLowerCase();})){v2notice('Така назва вже існує');return;}var f={id:v2id(),name:name,items:[]};pr.folders.push(f);v2save(data);if(V2.folderMovie)v2folderAdd(V2.folderMovie,f.id);v2drawFolders();});},'v2-new-folder'));
        V2.actions=buttons;V2.col=Math.min(V2.col,buttons.length-1);v2setFocus(buttons[V2.col]);
    }
    function v2profiles(){V2.stack.push({view:V2.view,zone:V2.zone,row:V2.row,col:V2.col,heroAction:V2.heroAction,seasonIndex:seasonIndex,page:V2.page,total:V2.total,gridPath:V2.gridPath,gridKind:V2.gridKind,gridTitle:V2.gridTitle,data:V2.data});V2.view='profiles';V2.zone='profiles';V2.col=0;v2draw();}
    function v2drawProfiles(){stopPreview();v2clear(V2.node);var d=v2folderStore();v2text(el('h1','',V2.node),'Локальні профілі');var grid=el('div','v2-folders',V2.node);V2.actions=[];
        d.profiles.forEach(function(p){V2.actions.push(v2btn(grid,(p.id===d.selected?'✓ ':'')+p.name,function(){d.selected=p.id;v2save(d);v2drawProfiles();},'v2-profile-tile'));});
        V2.actions.push(v2btn(grid,'＋ Новий профіль',function(){v2keyboard('Ім’я профілю',function(name){var d=v2folderStore(),id=v2id();d.profiles.push({id:id,name:name,folders:[],reactions:{}});d.selected=id;v2save(d);v2drawProfiles();});}));
        V2.actions.push(v2btn(grid,'⚙ Налаштування Lampa',function(){v2native(['settings']);}));
        V2.actions.push(v2btn(grid,'Штатне меню Lampa',function(){v2hide(false);try{L.Controller.toggle('menu');}catch(e){}}));
        V2.col=Math.min(V2.col,V2.actions.length-1);v2setFocus(V2.actions[V2.col]);
    }
    function v2keyboard(title,callback){V2.keyboard={title:title,value:'',callback:callback,view:V2.view,zone:V2.zone,col:V2.col,latin:false};V2.view='keyboard';V2.zone='keyboard';V2.col=0;v2draw();}
    function v2drawKeyboard(){v2clear(V2.node);var k=V2.keyboard;v2text(el('h1','',V2.node),k.title);v2text(el('p','v2-key-value',V2.node),k.value||'…');
        var g=el('div','v2-keyboard',V2.node),letters=(k.latin?'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789':'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ0123456789').split('');V2.actions=[];
        letters.concat(['Пробіл','⌫','UA/EN','Готово','Скасувати']).forEach(function(ch){V2.actions.push(v2btn(g,ch,function(){if(ch==='Готово'){var value=k.value.trim();if(!value)return;V2.keyboard=null;V2.view=k.view;V2.zone=k.zone;V2.col=k.col;k.callback(value);return;}if(ch==='Скасувати'){V2.keyboard=null;V2.view=k.view;V2.zone=k.zone;V2.col=k.col;v2draw();return;}if(ch==='UA/EN'){k.latin=!k.latin;}else if(ch==='⌫')k.value=k.value.slice(0,-1);else if(k.value.length<40)k.value+=ch==='Пробіл'?' ':ch;v2drawKeyboard();}));});
        V2.col=Math.min(V2.col,V2.actions.length-1);v2setFocus(V2.actions[V2.col]);
    }
    function v2back(){if(V2.view==='keyboard'){var k=V2.keyboard;V2.keyboard=null;V2.view=k.view;V2.zone=k.zone;V2.col=k.col;v2draw();return;}
        if(V2.fullPicker){V2.fullPicker=false;V2.folderMovie=null;V2.stack.pop();v2hide(false);try{L.Controller.toggle('full_start');if(V2.returnButton)L.Controller.collectionFocus(V2.returnButton,V2.returnButton.parentNode);}catch(e){}queueRefresh();return;}
        var s=V2.stack.pop();V2.request++;V2.loading=false;if(s){V2.view=s.view;V2.zone=s.zone;V2.row=s.row;V2.col=s.col;V2.heroAction=s.heroAction;seasonIndex=s.seasonIndex;V2.page=s.page;V2.total=s.total;V2.gridPath=s.gridPath;V2.gridKind=s.gridKind;V2.gridTitle=s.gridTitle;V2.data=s.data;V2.folderMovie=null;v2draw();return;}
        if(V2.zone==='rows'){V2.zone='hero';v2draw();return;}if(V2.zone!=='nav'){v2setNav();return;}v2hide(false);try{L.Controller.toggle('head');}catch(e){}
    }
    function v2enter(){if(V2.focus&&V2.focus.v2action)V2.focus.v2action();}
    function v2move(dx,dy){
        var z=V2.zone,r,buttons;
        if(z==='nav'){buttons=V2.nav.querySelectorAll('.v2-btn');if(dx){V2.navIndex=(V2.navIndex+dx+buttons.length)%buttons.length;v2setNav();}else if(dy>0){if(V2.view==='home'){V2.zone='hero';v2draw();}else{V2.zone=V2.view==='grid'?'grid':V2.view;v2draw();}}return;}
        if(z==='hero'){if(dx)v2cycle(dx);else if(dy>0){V2.zone='rows';V2.row=V2.col=0;V2.moreFocus=false;v2draw();}else if(dy<0){if(!V2.heroAction){V2.heroAction=1;v2heroPaint();}else v2setNav();}return;}
        if(z==='rows'){r=V2.rows[V2.row];if(dx){if(dx>0&&V2.col===r.items.length-1){if(V2.moreFocus)v2rowGrid(r);else{V2.moreFocus=true;v2drawRows();}}else{if(V2.moreFocus)V2.moreFocus=false;else V2.col=Math.max(0,Math.min(V2.col+dx,r.items.length-1));v2drawRows();}}else if(dy<0){V2.moreFocus=false;if(V2.row===0){V2.zone='hero';v2draw();}else{V2.row--;V2.col=0;v2drawRows();}}else if(dy>0){V2.row=Math.min(V2.rows.length-1,V2.row+1);V2.col=0;V2.moreFocus=false;v2drawRows();}return;}
        if(z==='grid'){var n=V2.col+dx+dy*7;if(n<0){if(dy<0&&V2.col<7)v2setNav();else v2page(-1);}else if(n>=V2.data.length){v2page(1);}else{V2.col=n;v2drawGrid();}return;}
        if(z==='keyboard'||z==='folders'||z==='profiles'){var width=z==='keyboard'?8:4,n2=V2.col+dx+dy*width;if(n2<0&&z!=='keyboard'&&dy<0){v2setNav();return;}if(n2>=0&&n2<V2.actions.length){V2.col=n2;v2setFocus(V2.actions[n2]);}return;}
    }
    function v2draw(){
        if(!V2.node)return;v2activeTabs();
        if(V2.view==='keyboard')return v2drawKeyboard();if(V2.view==='folders')return v2drawFolders();if(V2.view==='profiles')return v2drawProfiles();if(V2.view==='grid')return v2drawGrid();
        if(V2.zone==='rows')return v2drawRows();
        stopPreview();v2clear(V2.node);var heroPanel=el('div','v2-hero',V2.node),peek=el('div','v2-peek',V2.node);
        v2peek(peek);var old=V2.zone;V2.zone='hero';v2heroPaint();if(old==='nav')v2setNav();
    }
    function v2init(){
        if(V2.node)return;v2nav();V2.node=el('main','v2-main',root);V2.node.style.display='none';V2.nav.style.display='none';
        try{L.Controller.add(V2.name,{toggle:function(){v2show();v2draw();},left:function(){v2move(-1,0);},right:function(){v2move(1,0);},up:function(){v2move(0,-1);},down:function(){v2move(0,1);},enter:v2enter,back:v2back});}catch(e){}
    }
    function v2refresh(a,slide){
        if(!a||!slide||!live()||!L.Controller||!L.Controller.add||!L.Api||!L.Api.sources||!L.Api.sources.tmdb||!L.Api.sources.tmdb.get)return false;
        if(a.component==='full'){if(V2.opened&&!V2.fullPicker)v2hide(false);return !!V2.fullPicker;}
        if(a.component!=='main'&&!V2.opened){return false;}
        if(a.component!=='main'){v2hide(false);return false;}
        if(!permitted()){v2hide(false);return false;}if(!V2.opened&&(controller()==='menu'||controller()==='head'))return false;
        v2init();v2loadRows();v2loadSeason();
        if(V2.opened)return true;
        if(V2.returnFull){var s=V2.returnFull;V2.returnFull=null;V2.view=s.view;V2.zone=s.zone;V2.heroAction=s.heroAction;V2.row=s.row;V2.col=s.col;seasonIndex=s.seasonIndex;}
        v2show();try{L.Controller.toggle(V2.name);}catch(e){v2draw();}return true;
    }
    function v2fullPicker(d,button){V2.fullPicker=true;V2.returnButton=button;v2init();v2folders(d);}
    function v2reaction(d,kind){var store=v2folderStore(),p=v2profile(store),key=keyOf(d);if(!key)return false;var a=p.reactions||(p.reactions={});if(a[key]===kind)delete a[key];else a[key]=kind;v2save(store);return a[key]===kind;}
    function v2fullButtons(rec,text,nativeButtons){
        var d=rec.movie,actors=rec.data.persons&&rec.data.persons.cast||[],crew=rec.data.persons&&rec.data.persons.crew||[];
        var credits=el('div','v2-full-credits');var year=v2year(d),gen=(d.genres||[]).map(function(x){return x.name;}).filter(Boolean).join(' · '),duration=d.runtime||((d.episode_run_time||[])[0]);
        v2text(el('p','',credits),[year,gen,duration?duration+' хв':''].filter(Boolean).join(' · '));
        if(actors.length)v2text(el('p','',credits),'У ролях: '+actors.slice(0,3).map(function(x){return x.name;}).join(', '));
        var directors=crew.filter(function(x){return x.job==='Director';}).map(function(x){return x.name;});if(directors.length)v2text(el('p','',credits),'Режисер: '+directors.slice(0,3).join(', '));
        text.insertBefore(credits,nativeButtons);rec.v2extras=[credits];
        function action(label,fn,parent){var b=v2text(el('div','full-start__button selector v2-detail-action',parent||nativeButtons),label);b.addEventListener('hover:focus',function(){rec.item.last=b;});b.addEventListener('hover:enter',fn);b.addEventListener('click',fn);rec.v2extras.push(b);return b;}
        var similar=rec.data.simular&&rec.data.simular.results||rec.data.recomend&&rec.data.recomend.results||[];
        if(similar.length)action('▣ Схожі фільми',function(){v2fullPicker(null,rec.item.last);V2.fullPicker=true;V2.view='grid';V2.zone='grid';V2.gridTitle='Схожі фільми';V2.gridPath='';V2.data=v2list(similar,method(d));V2.col=0;v2draw();});
        var like=action('👍 Подобається',function(){var on=v2reaction(d,'like');like.classList.toggle('v2-reacted',on);dislike.classList.remove('v2-reacted');});
        var dislike=action('👎 Не подобається',function(){var on=v2reaction(d,'dislike');dislike.classList.toggle('v2-reacted',on);like.classList.remove('v2-reacted');});
        var react=(v2profile().reactions||{})[keyOf(d)];like.classList.toggle('v2-reacted',react==='like');dislike.classList.toggle('v2-reacted',react==='dislike');
        var folder=action('＋ Додати до папки',function(){v2fullPicker(d,folder);});
        var right=el('div','v2-detail-right',rec.node);rec.v2extras.push(right);
        var mute=action(flag('sound',true)?'🔊 Звук':'🔇 Без звуку',function(){var on=!flag('sound',true);L.Storage.set(ns+'sound',on);mute.textContent=on?'🔊 Звук':'🔇 Без звуку';},right);
        action('‹ Назад',function(){stopPreview();try{if(L.Activity.backward)L.Activity.backward();else L.Controller.enabled().controller.back();}catch(e){}},right);
    }

    function settings(){
        if(!L.SettingsApi)return;
        L.SettingsApi.addComponent({component:'cinema_lg',name:'Cinema LG',icon:'<svg viewBox="0 0 24 24" width="24" height="24"><rect x="2" y="4" width="20" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 21h8M10 8l6 3-6 3z" fill="currentColor" stroke="currentColor"/></svg>'});
        [['theme','Кінотеатральний інтерфейс','Верхня навігація, великий сезонний банер та папки',true],['trailers','Автоматичні трейлери','Офіційні YouTube-трейлери після паузи на картці',true],['sound','Звук трейлерів','Звук одразу, якщо дозволяє телевізор',true],['season','Сезонний банер','Різдво, Новий рік, Halloween і пори року',true]].forEach(function(v){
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
    ].join('\n')+'\n'+'body.cinema-lg-v2-active{background:#11151d!important}\nbody.cinema-lg-v2-active .wrap__left,body.cinema-lg-v2-active .head,body.cinema-lg-v2-active .activity--active .activity__body{visibility:hidden!important;pointer-events:none!important}\n.v2-nav,.v2-main{display:none}\nbody.cinema-lg-v2-active .v2-nav,body.cinema-lg-v2-active .v2-main{display:block;visibility:visible!important}\nbody.cinema-lg-v2-active .v2-nav{position:fixed;top:0;left:0;right:0;height:9.2vh;padding:0 3.4vw;background:#151c26;color:#f2f4f7;z-index:21;display:flex;align-items:center;justify-content:space-between;box-sizing:border-box;font:600 1.15vw Arial,sans-serif}\n.v2-brand{display:flex;align-items:center;white-space:nowrap;letter-spacing:.12em;font-size:1.3vw}\n.v2-mark{display:inline-block;background:#e50914;color:white;padding:.4em .55em;font-size:1.6em;border-radius:.28em;margin-right:.45em;letter-spacing:0;font-weight:900}\n.v2-tabs,.v2-nav-right{display:flex;align-items:center;white-space:nowrap}\n.v2-btn{display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;padding:.5em .75em;border-radius:.35em;background:#303a49;color:#f2f4f7;cursor:pointer;box-sizing:border-box;font-weight:650}\n.v2-tabs .v2-btn,.v2-nav-right .v2-btn{background:transparent;margin-right:.15em;color:#dbe0e7;font-size:.94em;border-radius:2em;padding:.55em .7em}\n.v2-tabs .v2-selected,.v2-nav .v2-focus{background:#f3f4f6!important;color:#141820!important}\n.v2-nav-right{font-size:.83em}\nbody.cinema-lg-v2-active .v2-main{position:fixed;left:3.4vw;right:3.4vw;top:10vh;bottom:1vh;z-index:20;background:#11151d;color:#f3f4f7;overflow:hidden;font:400 1.15vw Arial,sans-serif;box-sizing:border-box}\n.v2-main h1,.v2-main h2,.v2-main h3{margin:0;font-weight:760;letter-spacing:-.02em}\n.v2-main h1{font-size:2.9em;line-height:1.08}\n.v2-main h2{font-size:1.55em;line-height:1.2}\n.v2-main h3{font-size:1.4em}\n.v2-hero{height:73vh;position:relative;border-radius:1em;overflow:hidden;background:#273343 center center/cover no-repeat}\n.v2-shade{position:absolute;top:0;left:0;right:0;bottom:0;z-index:2;pointer-events:none;background:linear-gradient(90deg,rgba(7,11,17,.8),rgba(7,11,17,.25) 40%,transparent 75%),linear-gradient(0deg,rgba(9,12,17,.98),rgba(9,12,17,.66) 18%,transparent 52%)}\n.v2-hero-copy{position:absolute;z-index:4;left:2.4vw;bottom:3.4vh;width:70%;text-shadow:0 .12em .38em #000a}\n.v2-eyebrow{font-weight:750;color:#e0e4ea;letter-spacing:.14em;font-size:.9em;margin-bottom:.5em}\n.v2-hero h1{font-size:4em;line-height:1.02;margin:.16em 0}\n.v2-meta{font-size:1.12em;font-weight:650;color:#d9efe4}\n.v2-desc{font-size:1.05em;line-height:1.32;max-width:70%;margin:.55em 0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}\n.v2-hero-actions{display:flex;align-items:center;margin-top:.55em}\n.v2-hero-actions .v2-btn{font-size:1.15em;margin-right:.65em;text-shadow:none;background:#394350}\n.v2-hero-actions .v2-white{color:#171b22;background:#f4f4f4}\n.v2-hint{display:block;font-size:.72em;color:#c1cbd7;margin-top:.9em}\n.v2-counter{position:absolute;right:1.7vw;bottom:4vh;z-index:5;display:flex;align-items:center;font-size:1.1em}\n.v2-counter .v2-btn{font-size:1.2em;padding:.2em .6em;border-radius:100%;background:#171c28ad}\n.v2-count{padding:0 .75em;font-weight:700}\n.v2-focus{outline:.13em solid #fff!important;outline-offset:.12em;box-shadow:0 0 .7em #ffffff2b}\nbody.cinema-lg .v2-hero-stage{z-index:1;top:0;left:0;right:0;bottom:0;width:100%;height:100%;border-radius:0;background:transparent}\nbody.cinema-lg .v2-inline-stage{z-index:2;top:0;left:0;right:0;bottom:0;width:100%;height:100%;border-radius:0;background:transparent}\n.v2-trailer-status{font-size:.7em;color:#c1c8d0;line-height:1.3;min-height:.8em;margin-top:.25em}\n.v2-peek{padding-top:1.7vh}\n.v2-peek h2,.v2-nextrow h2{margin-bottom:1.5vh}\n.v2-row{display:flex;align-items:flex-start;overflow:hidden;padding:.28em;min-width:0}\n.v2-card{flex:0 0 23.5vh;width:23.5vh;min-width:0;margin:0 1vw 0 0;cursor:pointer;box-sizing:border-box}\n.v2-card .v2-poster{height:35.3vh;position:relative;background:#29313b center center/cover no-repeat;border-radius:.36em;overflow:hidden}\n.v2-card-title{font-size:.95em;font-weight:700;color:#f4f5f5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:.42em}\n.v2-card-year{font-size:.77em;color:#a6b3c0;margin-top:.28em}\n.v2-card.v2-focus{outline:none!important;box-shadow:none}\n.v2-card.v2-focus .v2-poster{outline:.14em solid #fff;outline-offset:.13em}\n.v2-card.v2-expanded{flex:0 0 62.75vh;width:62.75vh}\n.v2-card.v2-expanded .v2-poster{height:35.3vh}\n.v2-card.v2-expanded .v2-card-title{font-size:1.3em}\n.v2-inline-meta{font-size:.86em;color:#d9efe4;margin-top:.3em}\n.v2-inline-desc{font-size:.9em;line-height:1.27;max-height:2.55em;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}\n.v2-rank{position:absolute;left:.03em;bottom:-.14em;color:#1b2230;-webkit-text-stroke:.025em #a6b0be;font-size:10em;font-weight:900;line-height:1;pointer-events:none;text-shadow:0 0 .12em #111}\n.v2-expanded .v2-rank{display:none}\n.v2-section-head{display:flex;align-items:center;justify-content:space-between;margin:.15em 0 1.5vh;padding:0 .25em}\n.v2-section-head h1{font-size:2.5em;margin:0;color:#fff}\n.v2-section-head span,.v2-section-head small{font-size:.8em;color:#bac4d0}\n.v2-nextrow{margin-top:3.1vh}\n.v2-nextrow .v2-card .v2-poster{height:28vh}\n.v2-nextrow .v2-card{flex-basis:18.7vh;width:18.7vh}\n.v2-grid{display:flex;flex-wrap:wrap;align-items:flex-start;overflow:hidden;padding:.28em .4em 0}\n.v2-grid .v2-card{flex:0 0 12.1%;width:12.1%;margin-right:2%;margin-bottom:1.8vh}\n.v2-grid .v2-card:nth-child(7n){margin-right:0}\n.v2-grid .v2-card .v2-poster{height:28.5vh}\n.v2-pages{display:flex;justify-content:space-between;align-items:center;padding:.5em .4em;color:#acb7c6;font-size:.82em}\n.v2-empty{padding:2em;color:#aab6c6}\n.v2-folders,.v2-keyboard{display:flex;flex-wrap:wrap;align-items:stretch;padding:.4em 0}\n.v2-folder,.v2-folders>.v2-btn{flex:0 0 23%;width:23%;min-height:21vh;box-sizing:border-box;margin:0 2% 1.5vh 0;border-radius:.7em;background:linear-gradient(#2e3c4c,#202834);padding:.9em;border:1px solid #5b6a7b68;cursor:pointer}\n.v2-folder-mini{display:flex;height:20vh;background:#222b38;border-radius:.35em;overflow:hidden;margin-bottom:1.2vh}\n.v2-mini-poster{flex:1;background:#354151 center/cover no-repeat}\n.v2-folder p{font-size:.85em;color:#b6c5d1;margin:.5em 0 0}\n.v2-new-folder,.v2-profile-tile{font-size:1.3em;justify-content:center}\n.v2-keyboard .v2-btn{flex:0 0 11%;width:11%;margin:0 1.4% 1.4vh 0;min-height:6vh;font-size:1.2em}\n.v2-key-value{padding:.8em;background:#263345;font-size:1.4em;border-radius:.4em}\n.v2-notice{position:absolute;right:1vw;bottom:2vh;background:#283744;padding:.8em 1.3em;border:1px solid #8ca1b8;border-radius:.35em;z-index:8}\nbody.cinema-lg-v2-full .wrap__left,body.cinema-lg-v2-full .head{visibility:hidden!important;pointer-events:none!important}\nbody.cinema-lg-v2-full .wrap__content{width:100%!important;margin-left:0!important;left:0!important}\nbody.cinema-lg-v2-full .cinema-lg-full-start{position:relative;min-height:96vh!important;padding:1.8em 3.8vw!important;box-sizing:border-box;overflow:hidden;background:#0e141e}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start-new__body{position:relative;min-height:88vh;display:block!important}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start-new__left{position:absolute!important;top:-1.8em;left:-3.8vw;right:-3.8vw;bottom:-1.8em;width:auto!important;margin:0!important;z-index:0;pointer-events:none}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start-new__poster{position:absolute!important;top:0;left:0;right:0;bottom:0;width:100%!important;height:100%!important;padding-bottom:0!important}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start-new__left:after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;z-index:4;background:linear-gradient(90deg,rgba(10,15,24,.97) 0%,rgba(10,15,24,.86) 29%,rgba(10,15,24,.43) 56%,transparent 87%),linear-gradient(0deg,#0c1118c9,transparent 26%);pointer-events:none}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start-new__right{position:relative;z-index:5;width:43%!important;max-width:45vw!important;margin:0;color:#fff}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start-new__title{font-size:3.25em!important;line-height:1.04!important}\nbody.cinema-lg-v2-full .cinema-lg-full-start .cinema-lg-full-desc{font-size:1.12em;line-height:1.3;-webkit-line-clamp:3}\n.v2-full-credits{font-size:.92em;line-height:1.25;color:#d4dce7;margin:.55em 0}\n.v2-full-credits p{margin:.18em 0}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start-new__buttons{display:flex!important;flex-direction:column;align-items:stretch;width:85%;max-width:31vw}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start__button{min-height:2.1em;justify-content:flex-start;margin:.16em 0!important;box-sizing:border-box;background:#35404e!important;color:#fff!important;font-size:1em!important;padding:.45em .65em!important}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start__button.focus{background:white!important;color:#10151d!important}\nbody.cinema-lg-v2-full .cinema-lg-full-start .button--play{background:#f0f1f3!important;color:#111!important}\nbody.cinema-lg-v2-full .cinema-lg-full-start .v2-reacted{outline:.12em solid #86d6b2}\n.v2-detail-right{position:absolute;right:3.8vw;bottom:4vh;z-index:6;display:flex;flex-direction:column;min-width:7vw}\nbody.cinema-lg-v2-full .cinema-lg-full-start .cinema-lg-full-art>.cinema-lg-stage{-webkit-mask-image:none!important;mask-image:none!important}\n/* Full-page native layout: remove actual flex sidebar footprint and head padding. */\nbody.cinema-lg-v2-full .wrap__left{display:none!important}\nbody.cinema-lg-v2-full .wrap__content{padding-top:0!important;transform:none!important}\nbody.cinema-lg-v2-full .cinema-lg-full-start{min-height:100vh!important}\nbody.cinema-lg-v2-full .cinema-lg-full-start .full-start-new__right{padding-top:1.6vh}\nbody.cinema-lg-v2-full .activity--active .scroll--mask:not(.scroll--horizontal){-webkit-mask-image:none!important;mask-image:none!important}\nbody.cinema-lg-v2-full .activity--active .scroll--mask:not(.scroll--horizontal)>.scroll__content{padding-top:0!important}\n';
    if(window.appready)init();else if(L.Listener)L.Listener.follow('app',function(e){if(e.type==='ready')init();});
})();
