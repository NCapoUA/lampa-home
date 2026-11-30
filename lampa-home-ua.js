/* Lampa Home UA 0.5 — UTF-8, ES5 */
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
    var winners = {"1928":[939,28978,52679,53161,79757,83989,83990,104214],"1927":[631,28966,42565,79760,82474,102384],"1929":[65203,84274,85507,173582],"1930":[143,47250,80708,81847,85505,101383,108213],"1931":[977,3019,42816,42861,50600,84295,84299,85504,87306,173750],"1932":[875,13634,22649,33680,44892,106112],"1933":[31777,34463,39938,43122,56164,113638,233638,233644],"1934":[3078,28288,28564,43604,43689,43902,84097,177032,183187,233656,233669],"1935":[12311,19075,37089,43890,43892,43894,43896,43898,52863,58159,67626,120977,174988,197160],"1936":[20325,24807,31507,37658,43277,43881,43884,74469,80927,93313,130386,151848,202265,233693],"1937":[408,3598,14675,16515,22692,36652,43278,61647,66473,72640,74130,77250,130503,233708],"1938":[1976,10907,34106,42390,43839,43849,47166,60562,62567,78092,78734,112674,118889,235646,235647],"1939":[630,770,995,3083,3084,25016,42852,115109,130204,165917,235657,418956],"1940":[223,596,756,981,10895,12232,14710,36495,43818,43819,77744,83360,108222,131770,163882,236795,236799],"1941":[15,11360,11462,16442,21735,29451,38914,41495,43266,43705,43792,43798,44399,51024,84087,98478,131766,236802,236807,236820,236832],"1942":[3087,13485,19140,20640,23336,27367,28093,29882,32847,56143,63617,93331,93333,109933,110628,236836,236838],"1943":[289,15807,15855,27854,31770,33039,33600,39896,43516,43517,45220,48993,68440,74012,80616,93335,100605,236865,236874],"1944":[1939,13528,17661,18770,21622,22638,40144,42401,52362,84084,86120,101586,131764,180505,205685,240374],"1945":[3309,4174,16559,17641,17645,17889,19072,27686,28580,30177,32430,34127,40164,42295,43495,49011,75888,148075,150604,182756,240390,240400],"1946":[887,13850,14320,19049,28907,31206,43469,43471,54568,56135,240406,240410,240417],"1947":[11881,16391,17487,19490,27437,33667,39853,41206,43460,43466,88768,106825,108994,240423,240435,240444],"1948":[3090,5156,11016,17804,19542,20482,23383,29380,32558,34233,41131,43443,62000,62694,72668,107881,114471,126805,149245,162366,240429,240452],"1949":[1092,13909,15497,25430,25918,28571,29993,31516,31623,39314,43436,43437,43440,45578,65718,83773,114472,140693,240466],"1950":[548,599,705,11787,20088,24481,25209,25392,32078,43386,43388,46932,46990,114498,129529,162352,240461,242964,242968],"1952":[288,488,1810,3109,5000,10910,27191,28971,32499,46852,51406,51619,65787,84214,90968,179184,242989],"1951":[702,2769,16380,25673,27629,32961,98328,179182,242975,242980],"1953":[632,804,3110,8974,11383,11426,14117,16535,18019,29912,32089,43349,43350,46011,47675,68986,104989,162106,243003,243009],"1954":[173,405,654,2438,6620,16563,17729,17761,31372,34689,35580,41503,42328,114499,114500,163370,205712,243020,243023],"1955":[220,381,13936,15919,28575,33444,37853,39940,40633,43318,53879,65550,167097,203901,243030],"1956":[574,1712,2897,6844,15265,16520,28000,29592,38171,60234,69605,78331,107443,243025,243038,243043,243045],"1957":[826,15876,19426,28285,33668,40885,43232,100395,114502,133792,243161],"1958":[427,11331,11414,12501,17281,17352,28577,43136,47384,52779,56931,106927,114503,243179],"1959":[239,665,1940,2576,4952,12552,33725,40423,43103,71255,243183],"1960":[284,439,967,1941,2134,11209,11656,22013,23724,24167,39219,43039,53939,114506,129553,243193,243196,243202],"1961":[164,821,990,1725,10911,11602,20271,28569,53218,114507,128960,220905,243209,243218,243234],"1962":[595,947,1162,9289,10242,11897,13671,28367,33632,43001,114508,139592,234523],"1963":[422,2690,5769,8095,11576,24748,32488,37222,38805,42801,47249,74088,114509,146320],"1964":[433,658,5052,10604,11113,14241,14703,15421,30295,91288,149193,243247,243253,243260,243283],"1965":[660,907,11575,11694,15121,24134,25905,30080,33364,34063,42731,77915,84617,114510,243289],"1966":[396,789,874,1888,2161,15347,17768,20379,26508,29266,42726,209505,243295],"1967":[475,903,1654,1879,10633,16081,18978,32489,37247,66569,205704,243307,243314],"1968":[62,805,871,912,916,6003,16085,17917,18988,29146,30197,72585,81310,114511,118872,243319],"1969":[642,2721,3116,5179,14030,17529,22522,28145,28289,40140,58143,66027,114512,154645,243329],"1970":[651,4789,9062,9459,10671,11165,11202,20556,26451,31675,38953,42593,107486,209535],"1971":[466,482,1051,12335,14811,17875,25188,32082,38646,41357,46126,183859,185399,243349],"1972":[238,551,4593,5183,10238,10784,21711,38616,55106,243364,243368],"1973":[1675,7857,9277,9552,10236,11293,14328,38714,42458,114513,147199,243375],"1974":[240,829,4176,5919,11034,11123,16153,42448,42449,48277,243380,243386],"1975":[510,578,968,3121,3175,9764,16561,17599,31121,37339,208561,243396,243402],"1976":[794,891,1366,10730,10774,10803,19610,42232,42236,42238,207437,243408,243579,243586],"1977":[11,703,840,14741,33324,42222,42223,42231,77078,114514,127390,148514,243605],"1978":[1924,4192,4267,11327,11778,12185,16642,24153,26686,31657,42212,48346,92215,243616,243623],"1979":[28,348,659,10322,11121,12102,16858,17264,20283,20813,40842,42165,48274,113745],"1980":[1578,1891,3537,16619,16769,21028,38772,47466,90781,244350,244373],"1981":[85,814,9443,11816,11911,13665,18254,48496,62204,113815,114517,244363,244391,244396],"1982":[601,783,2623,5961,9576,11541,12614,15600,15764,81346,114516,244404,244415],"1983":[535,1892,9549,10269,11050,42121,114520,210972,244440,244449],"1984":[87,279,625,5968,13681,13763,15927,33138,38557,46088,48276,128956,244656],"1985":[105,606,2075,9281,10328,11177,11645,11703,16082,29263,44889,47908,48698,114521,244655,244664,244670],"1986":[679,744,792,1890,2753,5143,9426,11257,11416,11873,14670,114522,115505,147081],"1987":[88,117,746,2039,2614,5548,8989,10673,11174,11832,49565,182561,211375,244690],"1988":[380,623,856,859,1632,3525,4011,10868,11216,13482,13927,24679,31052,41954,47057,244701],"1989":[89,207,268,403,2604,2756,9665,10144,10161,10705,44231,44338,54825,114524,244708,244712],"1990":[251,581,769,861,1669,1700,8592,11673,38718,41326,41834],"1991":[177,274,280,820,1406,1541,10020,10337,38251,47207,114525,244724,244729,244733],"1992":[33,293,812,2470,2731,6114,8293,9361,9374,9475,10377,11386,41773,188425,244740,244749],"1993":[329,424,531,713,788,5503,9800,10436,47981,114526,162503],"1994":[13,522,680,1637,2759,4476,8587,11010,11318,11382,48273,50797,57834,113454,244864,244878],"1995":[197,451,532,568,629,687,862,880,4584,9598,10530,11448,35196,51352,57130,85778,244887],"1996":[275,409,602,784,3573,7863,8818,9327,9390,10548,10586,12498,244901,244906,244913],"1997":[489,597,607,637,2118,2898,9427,13929,17139,93114,113290,244914,244919],"1998":[857,1934,3033,4518,9837,12159,14283,20595,31662,48610,93980,244942],"1999":[14,99,226,603,1715,2668,3558,34045,37135,38577,46435,244937,244949],"2000":[98,146,462,786,1900,3536,8871,11004,12509,13930,58062,244954,244965],"2001":[120,129,453,585,676,808,824,855,1365,1591,2034,5279,8342,11889,36733,48617,51391],"2002":[64,65,121,423,590,1360,1430,1574,2757,4147,27042,87292,115479],"2003":[12,122,153,322,504,2289,8619,11042,12698,21131,26753,44472,194819,204781],"2004":[38,70,558,866,1392,1653,1677,1913,2567,9675,9806,11774,25126,48329,245005],"2005":[69,142,231,254,398,411,533,868,1640,1667,1904,1985,10476,31073,44360,245013],"2006":[58,582,773,1125,1164,1165,1251,1417,1422,1523,1781,1887,9836,14518,38635,116604,170057],"2007":[1407,2062,2268,2503,4347,4517,4566,5723,6977,7326,7345,7862,13362,13885,23764,245025],"2008":[155,4922,5038,8055,10139,10681,12162,12405,12783,14048,16804,20722,129235],"2009":[13475,14160,16869,18320,19995,22881,23128,25196,25376,25793,32389,47798],"2010":[7978,10193,12155,27205,37799,44214,44639,44716,45269,45317,58515,58763,113366,154576],"2011":[44826,44896,50014,55347,59436,60243,64328,65057,65754,71688,74643,82620,92965],"2012":[37724,62177,68718,68734,72976,82693,82695,84334,86412,86837,87827,89191,96724,97630,137648,140420,157289],"2013":[49047,64682,76203,109445,152532,152601,159014,160588,179144,209274,220809,234862,248808,249724],"2014":[85350,120467,157336,177572,190859,194662,205596,244786,249699,266856,273895,284293,293299,293310,351981],"2015":[76341,150540,206647,264644,264660,273248,281957,296098,306819,314365,318846,331781,336050,369364,369373],"2016":[259316,269149,278927,297761,313369,324786,329865,334541,375315,376867,377462,393457,399106,416211,427416,473278],"2017":[335984,354912,359940,374720,389015,398818,399055,399404,400617,419430,429191,432976,483306,492223],"2018":[284054,324857,332562,369972,375262,424694,426426,429197,465914,487558,490132,514754,515042,524288],"2019":[301528,331482,359724,466272,475557,491283,492188,496243,504608,515001,525661,530915,565716,569485,589739,600274],"2020":[502033,508442,577922,580175,582014,600354,612074,614560,615667,681015,682110,713776,741845,787428],"2021":[337404,370172,438631,511809,568124,581734,583406,600583,601329,601470,614917,615643,758866,776503,776527,777270,822582],"2022":[49046,76600,361743,505642,545611,555604,579974,777245,785084,889598,926676,995133,1041580],"2023":[346698,467244,508883,792307,840430,872585,915935,923939,940721,1056360,1058616,1156619,1178556,1195310,1214020],"2024":[402431,549509,693134,823219,933260,974576,974950,1000837,1013850,1064213,1171861,1232493,1277965],"2025":[83533,803796,858024,911430,1054867,1062722,1078605,1124566,1142149,1233413,1340625,1393151,1525091]};
    var prefix = 'home-ua/';
    var catalogs = {};
    var pageSize = 20;
    var minYear = 1990;
    var minRating = 5.5;
    var minVotes = 5;
    var countries = 'US CA GB IE FR DE IT ES PT BE NL LU CH AT DK SE NO FI IS PL CZ SK HU RO BG GR HR SI RS BA ME MK AL XK EE LV LT UA MD GE MT AD MC SM LI';
    var countryQuery = '&with_origin_country='+encodeURIComponent(countries.split(' ').join('|'));
    var today = dateKey(new Date());
    var year = Number(today.slice(0,4));
    var month = Number(today.slice(5,7));
    var season = month === 12 || (month === 1 && Number(today.slice(8)) <= 7)
      ? ['Зимові та різдвяні фільми',['christmas','christmas eve','christmas spirit','santa claus',"new year's eve",'winter','snow','snowstorm']]
      : month <= 2 ? ['Зимові вечори',['winter','snow','snowstorm','blizzard','ski resort','christmas']]
      : month <= 5 ? ['Весняний настрій',['spring','spring break','easter','gardening','flower garden']]
      : month <= 8 ? ['Літні пригоди',['summer','summer vacation','summer camp','beach vacation','road trip']]
      : month === 10 ? ['До Геловіну',['halloween','halloween party','trick or treat','haunted house','autumn']]
      : ['Осінній кінозал',['autumn','fall season','thanksgiving','halloween','back to school','harvest']];
    function define(key,title,type,extra) {
      catalogs[key] = {
        title:title, type:type, extra:extra || '', rows:[], waiting:[],
        cursor:{year:year,page:1}, ended:false
      };
    }
    define('season',season[0],'movie');
    define('movies','Нові фільми','movie','&without_genres=16');
    define('genres','Жанри','tiles');
    define('oscars','Фільми з «Оскаром»','awards');
    define('series','Нові серіали','tv');
    define('animation','Нові мультфільми','movie','&with_genres=16');
    genres.forEach(function(g){
      define('genre-'+g[0],g[1],'movie','&with_genres='+g[0]);
    });

    function get(url,page,ok,fail){source.get(url,{page:page},ok,fail);}
    function seasonalKeys(ok,fail){
      var ids=[], left=season[1].length;
      season[1].forEach(function(word){
        get('search/keyword?query='+encodeURIComponent(word),1,function(data){
          (data.results||[]).forEach(function(k){
            if(k.name.toLowerCase()===word && ids.indexOf(k.id)<0) ids.push(k.id);
          });
          finish();
        },finish);
      });
      function finish(){
        if(--left) return;
        if(!ids.length) return fail();
        catalogs.season.extra='&with_keywords='+encodeURIComponent(ids.join('|'));
        ok();
      }
    }
    function discover(cat,done,fail){
      var cur=cat.cursor, tv=cat.type==='tv';
      if(cur.year<minYear){cat.ended=true;return done([]);}
      var date=tv?'first_air_date':'primary_release_date';
      var yearKey=tv?'first_air_date_year':'primary_release_year';
      var end=cur.year===year?today:cur.year+'-12-31';
      var query='discover/'+cat.type+'?'+yearKey+'='+cur.year+'&'+date+'.lte='+end+
        '&sort_by=popularity.desc&vote_average.gte='+minRating+'&vote_count.gte='+minVotes+
        countryQuery+cat.extra;
      get(query,cur.page,function(data){
        var more=cur.page<Math.min(data.total_pages||0,500);
        cat.cursor={year:more?cur.year:cur.year-1,page:more?cur.page+1:1};
        if(cat.cursor.year<minYear) cat.ended=true;
        var results=data.results||[];
        results.forEach(function(m){m.media_type=cat.type;m.source='tmdb';});
        done(results);
      },fail);
    }
    function awards(cat,done,fail){
      var y=cat.cursor.year;
      while(y>=minYear && !winners[y]) y--;
      if(y<minYear){cat.ended=true;return done([]);}
      var ids=winners[y], pos=0,complete=0,items=[],failed=false;
      function next(){
        if(failed || pos>=ids.length) return;
        get('movie/'+ids[pos++],1,function(m){
          if(failed)return;
          var origins=m.origin_country||[];
          if(!origins.length) origins=(m.production_countries||[]).map(function(c){return c.iso_3166_1;});
          var matches=origins.some(function(c){return (' '+countries+' ').indexOf(' '+c+' ')>=0;});
          if(matches && m.vote_average>=minRating && m.vote_count>=minVotes){
            m.media_type='movie';m.source='tmdb';items.push(m);
          }
          if(++complete===ids.length){
            cat.cursor.year=y-1;
            items.sort(function(a,b){return (b.popularity||0)-(a.popularity||0) || a.id-b.id;});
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
      if(url.indexOf(prefix)!==0 || !catalogs[url.slice(prefix.length)])
        return originalList.apply(this,arguments);
      var page=Number(params.page)||1;
      var view=params.activity && params.activity.component;
      return list(url.slice(prefix.length),page,function(data){
        // The category keeps the initial page count unless the source updates it.
        if(view && !view.destroyed && typeof view.total_pages==='number') view.total_pages=data.total_pages;
        ok(data);
      },function(){
        if(view && view.next_wait && params.page===page) params.page=page-1;
        if(fail) fail();
      });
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
