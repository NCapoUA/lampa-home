/* Lampa Home UA 0.4 — UTF-8, ES5 */
(function () {
  'use strict';
  var L = window.Lampa;
  if (!L) return;
  function dateKey(date) {
    function pad(n) { return ('0' + n).slice(-2); }
    return date.getFullYear() + '-' + pad(date.getMonth()+1) + '-' + pad(date.getDate());
  }
  var genres = [
    [35, 'Комедії', '#a76515'], [27, 'Жахи', '#751d33'],
    [28, 'Бойовики', '#9d4318'], [53, 'Трилери', '#205168'],
    [878, 'Фантастика', '#4b407c'], [12,'Пригоди','#805924'], [18,'Драми','#585377'], [10751,'Сімейні','#287561'], [16,'Анімація','#7357aa'], [9648,'Детективи','#345064'], [10749,'Мелодрами','#884766'], [14,'Фентезі','#535586'], [36,'Історичні','#655843'], [80,'Кримінал','#45495e'], [99,'Документальні','#387057'], [10402,'Музичні','#753f72'], [10752,'Воєнні','#566247'], [37,'Вестерни','#795338'], [10770,'Телефільми','#4a6173']
  ];
  function tile(genre) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 540">' +
      '<rect width="360" height="540" fill="'+genre[2]+'"/>' +
      '<text x="180" y="280" fill="white" font-size="38" font-family="sans-serif" text-anchor="middle">'+genre[1]+'</text></svg>';
    return { id: -910000-genre[0], title: genre[1], name: genre[1],
      img: 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg), media_type: 'movie', source: 'tmdb' };
  }
  function start() {
    if (window.lampaHomeUaInstalled) return;
    if (!L.ContentRows || !L.Api || !L.Api.sources || !L.Api.sources.tmdb || !L.Api.sources.tmdb.get) {
      L.Noty.show('Для головної UA потрібна Lampa з ContentRows і джерелом TMDB');
      return;
    }
    var source = L.Api.sources.tmdb;
    // Award-winning movie IDs grouped by release year, from mattgrosso/film-awards-api.
    var prefix = 'home-ua/';
    var catalogs = {};
    var pageSize = 20;
    var minRating = 6.5;
    var minVotes = 50;
    var today = dateKey(new Date());
    var year = Number(today.slice(0,4));
    var month = Number(today.slice(5,7));
    var season = month === 12 || (month === 1 && Number(today.slice(8)) <= 7)
      ? ['Зимові та різдвяні фільми',['christmas',"new year's eve",'winter','snow']]
      : month <= 2 ? ['Зимові вечори',['winter','snow']]
      : month <= 5 ? ['Весняний настрій',['spring','spring break']]
      : month <= 8 ? ['Літні пригоди',['summer','summer vacation']]
      : month === 10 ? ['До Геловіну',['halloween']]
      : ['Осінній кінозал',['autumn','thanksgiving']];
    var recent = new Date();
    recent.setDate(recent.getDate()-90);
    function define(key,title,type,extra,minYear) {
      catalogs[key] = {
        title:title, type:type, extra:extra || '', minYear:minYear || 1874,
        rows:[], cursor:{year:year,page:1}, ended:false, waiting:[]
      };
    }
    define('season',season[0],'movie');
    define('movies','Нові фільми','movie','&without_genres=16&region=US&with_release_type=4&release_date.gte='+dateKey(recent)+'&release_date.lte='+today,recent.getFullYear());
    define('genres','Жанри','tiles');
    define('oscars','Фільми з «Оскаром»','awards');
    define('series','Нові серіали','tv','&first_air_date.gte='+dateKey(recent),recent.getFullYear());
    define('animation','Нові мультфільми','movie','&with_genres=16&region=US&with_release_type=4&release_date.gte='+dateKey(recent)+'&release_date.lte='+today,recent.getFullYear());
    genres.forEach(function(g){
      define('genre-'+g[0],g[1],'movie','&with_genres='+g[0]+(g[0]===35?'&without_genres=80,53,27,28,99':''));
    });

    function get(url,page,ok,fail){source.get(url,{page:page},ok,fail);}
    function seasonalKeys(ok,fail){
      var ids=[], left=season[1].length, failed=false;
      season[1].forEach(function(word){
        get('search/keyword?query='+encodeURIComponent(word),1,function(data){
          (data.results||[]).forEach(function(k){if(k.name.toLowerCase()===word) ids.push(k.id);});
          finish();
        },function(){failed=true;finish();});
      });
      function finish(){
        if(--left) return;
        if(failed || !ids.length) return fail();
        catalogs.season.extra='&with_keywords='+ids.join('|');
        ok();
      }
    }
    function discover(cat,done,fail){
      var cur=cat.cursor, tv=cat.type==='tv';
      if(cur.year<cat.minYear){cat.ended=true;return done([]);}
      var date=tv?'first_air_date':'primary_release_date';
      var end=cur.year===year?today:cur.year+'-12-31';
      var base='discover/'+cat.type+'?vote_average.gte='+minRating+'&vote_count.gte='+minVotes+'&'+date+'.lte='+end+cat.extra;
      function loadYear(y){
        var page=y===cur.year?cur.page:1;
        get(base+'&'+(tv?'first_air_date_year':'primary_release_year')+'='+y+'&sort_by=vote_average.desc',page,function(data){
          var more=page<Math.min(data.total_pages||0,500);
          cat.cursor={year:more?y:y-1,page:more?page+1:1};
          if(cat.cursor.year<cat.minYear) cat.ended=true;
          (data.results||[]).forEach(function(m){m.media_type=cat.type;m.source='tmdb';});
          done(data.results||[]);
        },fail);
      }
      // Recent releases can have a different regional release date from their primary year.
      if(cur.page>1 || cat.minYear>1874) return loadYear(cur.year);
      get(base+'&sort_by='+date+'.desc',1,function(data){
        var first=(data.results||[])[0];
        if(!first){
          if(data.total_pages>0) return loadYear(cur.year);
          cat.ended=true;
          return done([]);
        }
        var y=Number((first[tv?'first_air_date':'release_date']||'').slice(0,4));
        loadYear(y>=cat.minYear && y<=cur.year?y:cur.year);
      },fail);
    }
    function awards(cat,done,fail){
      var y=cat.cursor.year;
      while(y>=1900 && !winners[y]) y--;
      if(y<1900){cat.ended=true;return done([]);}
      var ids=winners[y], pos=0,complete=0,items=[],failed=false;
      function next(){
        if(failed || pos>=ids.length) return;
        get('movie/'+ids[pos++],1,function(m){
          if(failed)return;
          if(m.vote_average>=minRating && m.vote_count>=minVotes){
            m.media_type='movie';m.source='tmdb';items.push(m);
          }
          if(++complete===ids.length){
            cat.cursor.year=y-1;
            items.sort(function(a,b){return b.vote_average-a.vote_average || a.id-b.id;});
            done(items);
          }else next();
        },function(){if(!failed){failed=true;fail();}});
      }
      for(var i=0;i<Math.min(4,ids.length);i++) next();
    }
    function list(key,page,ok,fail){
      var cat=catalogs[key];
      cat.waiting.push({page:page,ok:ok,fail:fail});
      function pump(){
        if(cat.busy)return;
        var pending=cat.waiting.splice(0);
        pending.forEach(function(req){
          var offset=(req.page-1)*pageSize;
          if(cat.ended || cat.rows.length>offset+pageSize){
            req.ok({page:req.page,total_pages:Math.ceil(cat.rows.length/pageSize),
              results:cat.rows.slice(offset,offset+pageSize),source:'tmdb'});
          }else cat.waiting.push(req);
        });
        if(!cat.waiting.length)return;
        cat.busy=true;
        function error(){cat.busy=false;cat.waiting.splice(0).forEach(function(req){req.fail();});}
        function loaded(rows){
          cat.rows=cat.rows.concat(rows);
          cat.busy=false;pump();
        }
        if(cat.type==='tiles'){cat.ended=true;loaded(genres.map(tile));}
        else if(cat.type==='awards') awards(cat,loaded,error);
        else if(key==='season' && !cat.extra) seasonalKeys(function(){discover(cat,loaded,error);},error);
        else discover(cat,loaded,error);
      }
      pump();
    }
    var originalList=source.list;
    source.list=function(params,ok,fail){
      var url=params.url||'';
      if(url.indexOf(prefix)===0 && catalogs[url.slice(prefix.length)])
        return list(url.slice(prefix.length),Number(params.page)||1,ok,fail);
      return originalList.apply(this,arguments);
    };
    var push=L.Activity.push;
    L.Activity.push=function(activity){
      var card=activity && (activity.movie||activity.card);
      var id=Number(card && card.id || activity && activity.id);
      var key='genre-'+(-910000-id);
      if(activity && activity.component==='full' && catalogs[key])
        return push.call(this,{component:'category_full',source:'tmdb',page:1,title:catalogs[key].title,url:prefix+key});
      return push.apply(this,arguments);
    };
    ['season','movies','genres','oscars','series','animation'].forEach(function(key,index){
      var title=catalogs[key].title;
      L.ContentRows.add({name:'home_ua_'+key,title:title,screen:'main',index:index,call:function(){
        return function(callback){
          list(key,1,function(data){
            if(!data.results.length)return callback();
            // Lampa 3 uses total_pages for the More button, including short previews.
            var preview = data.results.slice(0,key==='genres'?5:12);
            callback({title:title,source:'tmdb',results:preview,
              page:1,url:prefix+key,more:true,total_pages:Math.max(2,data.total_pages)});
          },function(){callback();});
        };
      }});
    });
    window.lampaHomeUaInstalled=true;
  }
  if(window.appready) start();
  else L.Listener.follow('app',function(e){if(e.type==='ready') start();});
}());
