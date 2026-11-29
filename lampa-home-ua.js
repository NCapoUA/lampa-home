/* Lampa Home UA 0.1 — UTF-8, ES5 */
(function () {
  'use strict';
  var L = window.Lampa;
  if (!L) return;
  function season(date) {
    var month = date.getMonth() + 1;
    if (month === 12 || (month === 1 && date.getDate() <= 7))
      return ['Різдво й Новий рік', [771, 772, 508965, 5255, 8871, 10719]];
    if (month <= 2) return ['Зимові вечори', [109445, 57800, 8358, 9806, 411]];
    if (month <= 5) return ['Весняний настрій', [194, 4348, 508442, 11036, 101]];
    if (month <= 8) return ['Літні пригоди', [508943, 12, 177572, 58, 85]];
    if (month === 10) return ['До Геловіну', [948, 9479, 14836, 3597, 162]];
    return ['Осінній кінозал', [489, 207, 1585, 37165, 77]];
  }
  function dateKey(date) {
    function pad(n) { return ('0' + n).slice(-2); }
    return date.getFullYear() + '-' + pad(date.getMonth()+1) + '-' + pad(date.getDate());
  }
  var genres = [
    [35, 'Комедії', '#a76515'], [27, 'Жахи', '#751d33'],
    [28, 'Бойовики', '#9d4318'], [53, 'Трилери', '#205168'],
    [878, 'Фантастика', '#4b407c']
  ];
  function tile(genre) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 540">' +
      '<rect width="360" height="540" fill="'+genre[2]+'"/>' +
      '<text x="180" y="280" fill="white" font-size="38" font-family="sans-serif" text-anchor="middle">'+genre[1]+'</text></svg>';
    return { id: -910000-genre[0], title: genre[1], name: genre[1],
      img: 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg), media_type: 'movie' };
  }
  function start() {
    if (window.lampaHomeUaInstalled) return;
    if (!L.ContentRows || !L.Api.sources.tmdb || !L.Api.sources.tmdb.get) {
      L.Noty.show('Для головної UA потрібна Lampa з ContentRows і джерелом TMDB');
      return;
    }
    var source = L.Api.sources.tmdb;
    var push = L.Activity.push;
    L.Activity.push = function (activity) {
      var movie = activity && (activity.movie || activity.card);
      var id = Number(movie && movie.id || activity && activity.id);
      for (var i = 0; activity && activity.component === 'full' && i < genres.length; i++) {
        var genre = genres[i];
        if (id === -910000-genre[0]) {
          return push.call(this, {component:'category_full', source:'tmdb', page:1,
            title:genre[1], url:'discover/movie?with_genres='+genre[0] +
              '&sort_by=vote_average.desc&vote_count.gte=500'});
        }
      }
      return push.apply(this, arguments);
    };
    function row(index, name, title, loader) {
      L.ContentRows.add({name:'home_ua_'+name, title:title, screen:'main', index:index,
        call:function () {
          return function (callback) {
            loader(function (items, url, label) {
              if (!items || !items.length) return callback();
              callback({title:label || title, results:items, source:'tmdb', url:url || '',
                more:!!url, page:1});
            });
          };
        }
      });
    }
    function details(ids, done, label) {
      var items = [], remaining = ids.length;
      ids.forEach(function (id, index) {
        function end(movie) {
          if (movie && movie.id) { movie.media_type='movie'; items[index]=movie; }
          if (--remaining === 0) done(items.filter(Boolean), '', label);
        }
        source.get('movie/'+id, {page:1}, end, function () { end(null); });
      });
    }
    function releases(type, animation) {
      return function (done) {
        var now = new Date(), since = new Date(now);
        since.setDate(since.getDate()-90);
        var range = type === 'tv' ? 'first_air_date' : 'release_date';
        var url = 'discover/'+type+'?'+range+'.gte='+dateKey(since)+'&'+range+'.lte='+dateKey(now);
        if (type === 'tv') url += '&sort_by=first_air_date.desc';
        else url += '&with_release_type=4&region=US&sort_by=popularity.desc' +
          (animation ? '&with_genres=16' : '&without_genres=16');
        source.get(url, {page:1}, function (data) {
          var items = data && data.results || [];
          items.forEach(function (item) { item.media_type=type; });
          done(items, url);
        }, function () { done([]); });
      };
    }
    row(0,'season',season(new Date())[0],function(done) {
      var current = season(new Date());
      details(current[1],done,current[0]);
    });
    row(1,'movies','Нові фільми',releases('movie',false));
    row(2,'genres','Жанри',function(done) { done(genres.map(tile)); });
    row(3,'oscars','Фільми з «Оскаром»',function(done) {
      details([872585,399055,98,45269,76203,496243,545611,68718],done);
    });
    row(4,'series','Нові серіали',releases('tv',false));
    row(5,'animation','Нові мультфільми',releases('movie',true));
    window.lampaHomeUaInstalled=true;
  }
  if (window.appready) start();
  else L.Listener.follow('app',function(event) { if(event.type==='ready') start(); });
}());
