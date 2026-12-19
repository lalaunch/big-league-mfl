/* The Big League — core
   Rebuilds the MFL home page into the broadcast layout: hero row, quick links, matchups + deadlines,
   standings + power rank, news row, Legacy cards, ring race. MFL stays the league engine; every
   number on the page comes from MFL modules or from the FINALS / TOPGUN tables below. */
(function(){
  'use strict';

  var YEAR=2026;
  var LEAGUE='73086';
  var BASE='https://www42.myfantasyleague.com/'+YEAR;

  function clean(v){return String(v||'').replace(/\s+/g,' ').trim();}
  function esc(v){return clean(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');}
  function teamKey(v){return clean(v).toLowerCase().replace(/[^a-z0-9]/g,'');}

  function loadStyles(){
    [
      ['blx-dashboard','https://lalaunch.github.io/big-league-mfl/dashboard.css?v='+(window.BL_VERSION||'0')],
      ['blsn-network','https://lalaunch.github.io/big-league-mfl/sports-network.css?v='+(window.BL_VERSION||'0')]
    ].forEach(function(x){
      if(document.querySelector('link[data-'+x[0]+']')) return;
      var l=document.createElement('link');
      l.rel='stylesheet';
      l.href=x[1];
      l.setAttribute('data-'+x[0],'1');
      document.head.appendChild(l);
    });
  }

  function upgradeNav(){
    var nav=document.querySelector('.bl-mainnav');
    if(!nav || nav.getAttribute('data-blsn-upgraded')==='1') return;

    var tabLinks=Array.from(document.querySelectorAll('#homepagetabs a'));
    function hrefFor(rx,fallback){
      var a=tabLinks.find(function(x){return rx.test(clean(x.textContent));});
      return a&&a.href?a.href:fallback;
    }

    var extras=[
      {label:'Messages',href:BASE+'/mb/board_show.pl?bid=202673086'},
      {label:'History',href:hrefFor(/history/i,BASE+'/home/'+LEAGUE+'#3')},
      {label:'Rules',href:hrefFor(/league rules/i,BASE+'/home/'+LEAGUE+'#1')}
    ];

    var existing=Array.from(nav.querySelectorAll('a')).map(function(a){return clean(a.textContent).toLowerCase();});
    extras.forEach(function(x){
      if(existing.indexOf(x.label.toLowerCase())>=0) return;
      var a=document.createElement('a');
      a.href=x.href;
      a.textContent=x.label;
      nav.appendChild(a);
    });

    nav.setAttribute('data-blsn-upgraded','1');
    var tabs=document.querySelector('.main_tabmenu');
    if(tabs) tabs.style.setProperty('display','none','important');
  }

  function getLatestTransaction(){
    var table=document.querySelector('#transactions');
    if(!table) return null;
    var direct=table.querySelector('td.transaction');
    if(direct){
      var row=direct.closest('tr');
      var team=row && (row.querySelector('td.franchisename,td.franchise') || row.querySelector('a[class*="franchise_"]'));
      var date=row && row.querySelector('td.timestamp,td.date');
      return {team:clean(team&&team.textContent),text:clean(direct.textContent),date:clean(date&&date.textContent)};
    }
    var rows=Array.from(table.querySelectorAll('tr'));
    for(var i=0;i<rows.length;i++){
      var text=clean(rows[i].textContent);
      if(!/\b(acquired|dropped|traded|claimed|waived|activated|deactivated|promoted|demoted|signed|released)\b|gave up|picked up/i.test(text)) continue;
      var cells=Array.from(rows[i].querySelectorAll('td'));
      var tx=cells.find(function(c){return /\b(acquired|dropped|traded|claimed|waived|activated|deactivated|promoted|demoted|signed|released)\b|gave up|picked up/i.test(clean(c.textContent));});
      var teamEl=rows[i].querySelector('a[class*="franchise_"]')||rows[i].querySelector('td.franchisename,td.franchise');
      var dateEl=rows[i].querySelector('td.timestamp,td.date');
      return {team:clean(teamEl&&teamEl.textContent),text:clean(tx?tx.textContent:text),date:clean(dateEl&&dateEl.textContent)};
    }
    return null;
  }

  function getTopic(){
    var links=Array.from(document.querySelectorAll('#message_board_summary a'));
    for(var i=0;i<links.length;i++){
      var t=clean(links[i].textContent);
      if(t && !/view message board/i.test(t)) return t;
    }
    return 'mKp looking to trade 2nd round for cash';
  }

  function getClosestMatchup(){
    var table=document.querySelector('#next_weeks_fantasy_schedule');
    if(!table) return null;
    var rows=Array.from(table.querySelectorAll('tbody>tr')).filter(function(r){return !r.classList.contains('reportfooter') && r.querySelector('a[class*="franchise_"]');});
    var best=null;
    for(var i=0;i+1<rows.length;i+=2){
      var a=rows[i].querySelector('a[class*="franchise_"]');
      var b=rows[i+1].querySelector('a[class*="franchise_"]');
      if(!a||!b) continue;
      var spread=clean(Array.from(rows[i].querySelectorAll('.points')).concat(Array.from(rows[i+1].querySelectorAll('.points'))).map(function(x){return x.textContent;}).join(' '));
      var val=999;
      if(/even/i.test(spread)) val=0;
      else {var m=spread.match(/[-+]?\d+(?:\.\d+)?/);if(m) val=Math.abs(parseFloat(m[0]));}
      if(!best||val<best.val) best={val:val,a:clean(a.textContent),b:clean(b.textContent),spread:spread||'Line pending'};
    }
    return best;
  }

  function latestHtml(){
    var tx=getLatestTransaction();
    if(!tx) return '<div class="blx-main" data-blx-latest-main>See Recent Transactions.</div><div class="blx-sub" data-blx-latest-sub>Waiting for MFL transaction data.</div>';
    return '<div class="blx-main" data-blx-latest-main>'+esc((tx.team?tx.team+' — ':'')+tx.text)+'</div><div class="blx-sub" data-blx-latest-sub>'+esc(tx.date||'Latest MFL transaction')+'</div>';
  }

  /* ---------------- Championship count: the league's plaques, 1990-2025 (2026-09-07) ----------------
     Source of record: the three "BIG LEAGUE RECORD" plaque files Dan keeps (champion "over" runner-up,
     every season since 1990). MFL's League Champions page (options O=194) only starts in 2004 and
     disagrees with the plaques in three seasons (2011, 2020, 2022 runner-up) and is blank for 2021, so
     it is used only to APPEND seasons newer than the last plaque row. To add a season, add a row here. */
  var FINALS=[
    [1990,'Hartland Hitmen','L.A. Launch'],
    [1991,'L.A. Launch','Terminators'],
    [1992,'Kansas City Killers','L.A. Launch'],
    [1993,'Orlando Vipers','San Francisco Freeze'],
    [1994,'Terminators','Orlando Vipers'],
    [1995,'Kansas City Killers','Hartland Hitmen'],
    [1996,'Orlando Vipers','Kansas City Killers'],
    [1997,'Reno Gamblers','L.A. Launch'],
    [1998,'Reno Gamblers','L.A. Launch'],
    [1999,'Hartland Hitmen','Kansas City Killers'],
    [2000,'Hartland Hitmen','Kansas City Killers'],
    [2001,'Hartland Hitmen','Cincinnati Stormtroopers'],
    [2002,'Orlando Vipers','L.A. Launch'],
    [2003,'Orlando Vipers','L.A. Launch'],
    [2004,'L.A. Launch','Reno Gamblers'],
    [2005,'L.A. Launch','Jersey Jackhammers'],
    [2006,'Orange County Mad Hatters','Brooklyn Brawlers'],
    [2007,'Reno Gamblers','Kansas City Killers'],
    [2008,'L.A. Launch','Cincinnati Stormtroopers'],
    [2009,'Reno Gamblers','Orlando Vipers'],
    [2010,'Orlando Vipers','Brooklyn Brawlers'],
    [2011,'Kansas City Killers','L.A. Launch'],
    [2012,'Cincinnati Stormtroopers','Kansas City Killers'],
    [2013,'Sussex Stonemen','Reno Gamblers'],
    [2014,'L.A. Launch','Tampa Bay Roxx Gang'],
    [2015,'Reno Gamblers','L.A. Launch'],
    [2016,'Kansas City Killers','Tampa Bay Roxx Gang'],
    [2017,'L.A. Launch','Reno Gamblers'],
    [2018,'Jersey Jackhammers','Milwaukee Killer Pugs'],
    [2019,'Reno Gamblers','Bristol Steampunks'],
    [2020,'L.A. Launch','Reno Gamblers'],
    [2021,'Tampa Bay Roxx Gang','Reno Gamblers'],
    [2022,'Reno Gamblers','L.A. Launch'],
    [2023,'Brooklyn Brawlers','Bristol Steampunks'],
    [2024,'Tampa Bay Roxx Gang','Bristol Steampunks'],
    [2025,'Milwaukee Killer Pugs','L.A. Launch']
  ];
  /* Top Gun Trophy, from MFL League Awards (options O=202), 2000-2025, as listed by Dan 2026-09-07.
     MFL is the only record of this award. Seasons newer than the last row are appended from the awards page. */
  var TOPGUN=[
    [2000,'L.A. Launch'],[2001,'Cincinnati Stormtroopers'],[2002,'Orlando Vipers'],[2003,'Orlando Vipers'],
    [2004,'L.A. Launch'],[2005,'L.A. Launch'],[2006,'Tampa Bay Roxx Gang'],[2007,'Tampa Bay Roxx Gang'],
    [2008,'L.A. Launch'],[2009,'Tampa Bay Roxx Gang'],[2010,'Orlando Vipers'],[2011,'L.A. Launch'],
    [2012,'L.A. Launch'],[2013,'L.A. Launch'],[2014,'Orlando Vipers'],[2015,'Phelps Phantoms'],
    [2016,'Brooklyn Brawlers'],[2017,'Jersey Jackhammers'],[2018,'Orlando Vipers'],[2019,'Phelps Phantoms'],
    [2020,'Reno Gamblers'],[2021,'Brooklyn Brawlers'],[2022,'Reno Gamblers'],[2023,'Brooklyn Brawlers'],
    [2024,'Reno Gamblers'],[2025,'L.A. Launch']
  ];
  var CANON=['L.A. Launch','Reno Gamblers','Orlando Vipers','Hartland Hitmen','Kansas City Killers','Tampa Bay Roxx Gang','Terminators','Orange County Mad Hatters','Cincinnati Stormtroopers','Sussex Stonemen','Jersey Jackhammers','Brooklyn Brawlers','Milwaukee Killer Pugs','Bristol Steampunks','Winnebago Campers','Delafield Draft Attics','San Francisco Freeze','Phelps Phantoms'];

  function canonName(raw){
    var k=teamKey(raw);
    for(var i=0;i<CANON.length;i++){
      var ck=teamKey(CANON[i]);
      if(ck===k) return CANON[i];
      if((ck.indexOf(k)===0&&ck.length-k.length<=2)||(k.indexOf(ck)===0&&k.length-ck.length<=2)) return CANON[i]; /* "MILWAUKEE KILLER PUG" as typed in MFL */
    }
    return clean(raw).toLowerCase().replace(/\b\w/g,function(c){return c.toUpperCase();});
  }

  /* Seasons newer than the tables, read from MFL: League Champions (O=194) for finals, League Awards (O=202)
     for Top Gun. Same-origin fetches; either one failing just leaves the tables as rendered. */
  function loadNewerSeasons(cb){
    var lastF=FINALS[FINALS.length-1][0],lastT=TOPGUN[TOPGUN.length-1][0],done=false,pending=2,finals=[],topgun=[];
    function finish(){if(done)return;done=true;cb({finals:finals,topgun:topgun});}
    function one(){if(--pending<=0)finish();}
    setTimeout(finish,6000);
    try{
      fetch(BASE+'/options?L='+LEAGUE+'&O=194',{credentials:'same-origin'}).then(function(r){return r.text();}).then(function(html){
        var doc=new DOMParser().parseFromString(html,'text/html');
        var year=null,by={};
        Array.from(doc.querySelectorAll('table.report tr')).forEach(function(tr){
          var th=tr.querySelector('th[colspan]');
          if(th&&/^\d{4}$/.test(clean(th.textContent))){year=parseInt(clean(th.textContent),10);return;}
          var rank=tr.querySelector('td.rank'),name=tr.querySelector('td.franchisename');
          if(year&&year>lastF&&rank&&name){by[year]=by[year]||{};by[year][parseInt(rank.textContent,10)]=canonName(name.textContent);}
        });
        finals=Object.keys(by).filter(function(y){return by[y][1];}).sort().map(function(y){return [parseInt(y,10),by[y][1],by[y][2]||''];});
        one();
      }).catch(one);
      fetch(BASE+'/options?L='+LEAGUE+'&O=202',{credentials:'same-origin'}).then(function(r){return r.text();}).then(function(html){
        var doc=new DOMParser().parseFromString(html,'text/html');
        Array.from(doc.querySelectorAll('table.report tr')).forEach(function(tr){
          var y=tr.querySelector('td.year'),a=tr.querySelector('td.awardtitle'),n=tr.querySelector('td.franchisename');
          if(!y||!a||!n) return;
          var yr=parseInt(clean(y.textContent),10);
          if(yr>lastT&&/top gun/i.test(a.textContent)) topgun.push([yr,canonName(n.textContent)]);
        });
        topgun.sort(function(p,q){return p[0]-q[0];});
        one();
      }).catch(one);
    }catch(e){finish();}
  }

  function ringRace(extra){
    extra=extra||{};
    var rows=FINALS.concat(extra.finals||[]),guns=TOPGUN.concat(extra.topgun||[]);
    var teams={};
    /* One franchise under two names (Dan, 2026-09-07): Hartland Hitmen became Sussex Stonemen. Counted together. */
    var SAME={'Hartland Hitmen':'Hartland Hitmen / Sussex Stonemen','Sussex Stonemen':'Hartland Hitmen / Sussex Stonemen'};
    function T(n){n=SAME[n]||n;return teams[n]||(teams[n]={name:n,titles:0,runners:0,topgun:0,titleYears:[],runnerYears:[],topgunYears:[]});}
    rows.forEach(function(r){
      T(r[1]).titles++;T(r[1]).titleYears.push(r[0]);
      if(r[2]){T(r[2]).runners++;T(r[2]).runnerYears.push(r[0]);}
    });
    guns.forEach(function(g){T(g[1]).topgun++;T(g[1]).topgunYears.push(g[0]);});
    var list=Object.keys(teams).map(function(k){return teams[k];});
    /* Top Gun is display only (Dan, 2026-09-07): rank on titles, then runner-ups. */
    list.sort(function(a,b){return b.titles-a.titles||b.runners-a.runners||a.name.localeCompare(b.name);});
    var rank=0;
    function same(a,b){return a.titles===b.titles&&a.runners===b.runners;}
    list.forEach(function(t,i){
      if(i===0||!same(t,list[i-1])) rank=i+1;
      t.rank=rank;
      t.tie=list.some(function(o){return o!==t&&same(o,t);});
    });
    return {list:list,max:Math.max(1,list[0].titles),seasons:rows.length,first:rows[0][0],last:rows[rows.length-1][0],champs:list.filter(function(t){return t.titles>0;}).length,gunFirst:guns[0][0],gunLast:guns[guns.length-1][0]};
  }

  function ringCards(data){
    var logos=getLogoMap();
    return data.list.map(function(t){
      var logo=logos[teamKey(t.name)];
      var crest=logo?'<img class="blx-ring-crest" src="'+esc(logo)+'" alt="" aria-hidden="true">':'<span class="blx-ring-mono">'+esc((t.name.match(/\b[A-Za-z]/g)||[t.name.charAt(0)]).slice(0,2).join('').toUpperCase())+'</span>';
      var years=t.titleYears.slice().sort().map(function(y){return '<span>'+y+'</span>';}).join('');
      var tier=t.rank===1?'gold':t.rank===2?'silver':t.rank===3?'bronze':'';
      var bar=Math.round(100*t.titles/data.max);
      return '<div class="blx-ring-card'+(tier?' blx-tier-'+tier:'')+(t.titles===0?' blx-ring-noring':'')+'" style="--bar:'+bar+'%">'+
        '<span class="blx-ring-rank">'+(t.tie?'T-':'')+t.rank+'</span>'+crest+
        '<div class="blx-ring-body"><div class="blx-ring-name">'+esc(t.name)+'</div>'+(years?'<div class="blx-ring-years">'+years+'</div>':'')+'</div>'+
        '<div class="blx-ring-stats">'+
          '<div class="blx-ring-titles" title="Championships: '+esc(t.titleYears.join(', ')||'none')+'"><b>'+t.titles+'</b><small>'+(t.titles===1?'title':'titles')+'</small></div>'+
          '<div class="blx-ring-runner" title="Runner-up: '+esc(t.runnerYears.join(', ')||'none')+'"><b>'+t.runners+'</b><small>runner-up</small></div>'+
          '<div class="blx-ring-gun" title="Top Gun Trophy: '+esc(t.topgunYears.join(', ')||'none')+'"><b>'+t.topgun+'</b><small>top gun</small></div>'+
        '</div>'+
        '<i class="blx-ring-bar"></i></div>';
    }).join('');
  }

  function ringNote(data){
    return data.seasons+' completed seasons \u2022 '+data.champs+' championship franchises \u2022 champions and runners-up from the league plaques, '+data.first+'-'+data.last+' \u2022 Top Gun Trophy from MFL league awards, '+data.gunFirst+'-'+data.gunLast;
  }

  function upgradeRingRace(){
    var box=document.querySelector('.blx-count-feature .blx-trophies');
    if(!box||box.getAttribute('data-blsn-live')==='1') return;
    box.setAttribute('data-blsn-live','1');
    loadNewerSeasons(function(extra){
      if(!extra.finals.length&&!extra.topgun.length) return; /* the table render already stands */
      var data=ringRace(extra);
      box.innerHTML=ringCards(data);
      var note=box.parentNode.querySelector('.blx-note');
      if(note) note.textContent=ringNote(data);
    });
  }

  function trophyRows(){
    return ringCards(ringRace(null));
  }

  /* ---------------- Team pages (2026-09-08) ----------------
     Any page whose sub-nav reads "TEAM: Main | Roster | ..." gets a franchise hero: crest, name,
     division / record / points, the sub-nav as tabs, and player art on the right when
     assets/players/<slug>.webp exists (else the crest, faded). Colors per franchise are the
     TEAMS map; tune there. Stats come from the Franchise Information table on O=01, fetched
     same-origin on the other franchise pages. */
  var TEAMS={
    '0001':{name:'Tampa Bay Roxx Gang',slug:'tampa-bay-roxx-gang',t1:'#8f0f1f',t2:'#d8dde6'},
    '0002':{name:'LA Launch',slug:'la-launch',t1:'#1f3dd6',t2:'#ffd200'},
    '0003':{name:'Reno Gamblers',slug:'reno-gamblers',t1:'#0a7d3e',t2:'#f4c745'},
    '0004':{name:'Bristol Steampunks',slug:'bristol-steampunks',t1:'#7a4a1d',t2:'#d8b46a'},
    '0005':{name:'Delafield Draft Attics',slug:'delafield-draft-attics',t1:'#1a49c8',t2:'#d8dde6'},
    '0006':{name:'Kansas City Killers',slug:'kansas-city-killers',t1:'#b3122e',t2:'#d8dde6'},
    '0007':{name:'Brooklyn Brawlers',slug:'brooklyn-brawlers',t1:'#2b2b2b',t2:'#e63946'},
    '0008':{name:'Winnebago Campers',slug:'winnebago-campers',t1:'#1f6f3f',t2:'#e8dcc0'},
    '0009':{name:'Jersey Jackhammers',slug:'jersey-jackhammers',t1:'#b3122e',t2:'#d8dde6'},
    '0010':{name:'Milwaukee Killer Pugs',slug:'milwaukee-killer-pugs',t1:'#7b1e1e',t2:'#f4c745'}
  };
  var HOSTED='https://lalaunch.github.io/big-league-mfl/';
  var BLV=window.BL_VERSION||'0';

  function findTeamSubnav(){
    var hs=Array.from(document.querySelectorAll('h3'));
    for(var i=0;i<hs.length;i++){
      var t=clean(hs[i].textContent);
      if(/:\s*Main\b/.test(t) && /\|\s*Roster\b/i.test(t)) return hs[i];
    }
    return null;
  }
  function franchiseIdFrom(h3){
    var a=Array.from(h3.querySelectorAll('a')).map(function(x){return x.href;}).join(' ');
    var m=a.match(/[?&]F=(\d{4})/); if(m) return m[1];
    var img=document.querySelector('img[id^="franchiselogo_"]');
    if(img){m=img.id.match(/(\d{4})$/); if(m) return m[1];}
    m=location.search.match(/[?&]F=(\d{4})/); return m?m[1]:null;
  }
  function statsFromDoc(doc){
    var out={};
    Array.from(doc.querySelectorAll('table.report tr')).forEach(function(tr){
      var tds=tr.querySelectorAll('td'); if(tds.length<2) return;
      var k=clean(tds[0].textContent).replace(/:$/,''), v=clean(tds[1].textContent);
      if(/^Division/i.test(k)) out.division=v;
      else if(/^Record/i.test(k)) out.record=(v.match(/\d+\s*-\s*\d+\s*-\s*\d+/)||[v])[0].replace(/\s+/g,'');
      else if(/^YTD Points/i.test(k)) out.points=v;
    });
    return out;
  }
  /* Big League championship trophies for the team hero: one cup per title in FINALS
     (the plaques), year on the base. Matched on teamKey so "L.A. Launch" in the
     plaques finds "LA Launch" in TEAMS. The merged Hitmen/Stonemen franchise is
     not an active team, so no SAME lookup is needed here. */
  function trophyRow(teamName){
    var k=teamKey(teamName), years=[];
    FINALS.forEach(function(r){if(teamKey(r[1])===k) years.push(r[0]);});
    if(!years.length) return '';
    var cup='<img src="'+HOSTED+'assets/trophies/big-league-trophy.webp?v='+BLV+'" alt="" loading="lazy">';
    return '<div class="blt-trophies" title="Big League Championships: '+years.join(', ')+'">'+
      years.map(function(y){return '<span class="blt-trophy">'+cup+'<b>'+y+'</b></span>';}).join('')+
      '</div>';
  }
  /* Top Gun tile for the team hero: the Top Gun plaque photo (assets/trophies/top-gun-trophy.webp,
     wall keyed out 2026-09-09), one per Top Gun season in TOPGUN (MFL League Awards), year under each. Sits in the stat
     row after Division. Empty string when the team has none. */
  function topGunTile(teamName){
    var k=teamKey(teamName), years=[];
    TOPGUN.forEach(function(r){if(teamKey(r[1])===k) years.push(r[0]);});
    if(!years.length) return '';
    return '<div class="blt-stat blt-topgun" title="Top Gun Trophies: '+years.join(', ')+'">'+
      '<div class="blt-topgun-row">'+years.map(function(y){return '<span class="blt-topgun-cup"><img src="'+HOSTED+'assets/trophies/top-gun-trophy.webp?v='+BLV+'" alt="" loading="lazy"><b>'+y+'</b></span>';}).join('')+'</div>'+
      '<small>Top Gun</small></div>';
  }
  function renderTeamHero(hero,team,id,stats){
    var subnav=hero.getAttribute('data-subnav')||'';
    hero.innerHTML=
      '<div class="blt-crest-wrap"><img class="blt-crest" src="'+HOSTED+'assets/logos/'+team.slug+'.webp?v='+BLV+'" alt=""></div>'+
      '<div class="blt-copy"><div class="blt-eyebrow">The Big League'+(stats.division?' • '+esc(stats.division)+' Division':'')+'</div>'+
        '<div class="blt-namerow"><h1 class="blt-name" data-text="'+esc(team.name)+'">'+esc(team.name)+'</h1>'+trophyRow(team.name)+'</div>'+
        '<div class="blt-stats">'+
          (stats.record?'<div class="blt-stat"><b>'+esc(stats.record)+'</b><small>Record</small></div>':'')+
          (stats.points?'<div class="blt-stat"><b>'+esc(stats.points)+'</b><small>YTD points</small></div>':'')+
          (stats.division?'<div class="blt-stat"><b>'+esc(stats.division)+'</b><small>Division</small></div>':'')+
          topGunTile(team.name)+
        '</div>'+
        '<nav class="blt-subnav">'+subnav+'</nav></div>'+
      '<div class="blt-art blt-art-crest"><img src="'+HOSTED+'assets/logos/'+team.slug+'.webp?v='+BLV+'" alt=""></div>';
    var art=new Image();
    art.onload=function(){var box=hero.querySelector('.blt-art');box.classList.remove('blt-art-crest');if(art.naturalWidth/art.naturalHeight<0.5) box.classList.add('blt-art-tall'); /* full-body render: scale up, crop at the knees */ box.innerHTML='';box.appendChild(art);};
    art.alt='';
    art.src=HOSTED+'assets/players/'+team.slug+'.webp?v='+BLV;
  }
  function buildTeamPage(){
    if(document.querySelector('.blt-hero')) return true;
    var h3=findTeamSubnav(); if(!h3) return false;
    var id=franchiseIdFrom(h3), team=id&&TEAMS[id]; if(!team) return false;
    document.body.classList.add('blt-page');
    var hero=document.createElement('section');
    hero.className='blt-hero';
    hero.style.setProperty('--t1',team.t1); hero.style.setProperty('--t2',team.t2);
    var parts=[];
    Array.from(h3.childNodes).forEach(function(n){
      if(n.nodeType===1&&n.tagName==='A') parts.push('<a href="'+esc(n.href)+'">'+esc(n.textContent)+'</a>');
      else if(n.nodeType===3){
        var bits=n.textContent.split('|');
        bits.forEach(function(b){b=clean(b).replace(/^.*?:\s*/,'');if(b&&!/^\|?$/.test(b)) parts.push('<span>'+esc(b)+'</span>');});
      }
    });
    hero.setAttribute('data-subnav',parts.join(''));
    h3.classList.add('blt-old-subnav');
    h3.parentNode.insertBefore(hero,h3);
    var stats=statsFromDoc(document);
    renderTeamHero(hero,team,id,stats);
    if(!stats.record){
      fetch(BASE+'/options?L='+LEAGUE+'&F='+id+'&O=01',{credentials:'same-origin'}).then(function(r){return r.text();}).then(function(html){
        var doc=new DOMParser().parseFromString(html,'text/html');
        renderTeamHero(hero,team,id,statsFromDoc(doc));
      }).catch(function(){});
    }
    return true;
  }

  function getLogoMap(){
    var map={};
    Array.from(document.querySelectorAll('#standings tr')).forEach(function(row){
      var team=row.querySelector('a[class*="franchise_"]');
      var img=row.querySelector('img');
      if(team&&img&&img.src) map[teamKey(team.textContent)]=img.src;
    });
    return map;
  }

  /* Championship banners (2026-09-09): one hanging pennant per Big League title in
     FINALS, newest first, in the champion's colors. Active teams take colors and crest
     from TEAMS; the retired franchises get a heritage palette and the league star. */
  var HERITAGE={
    'hartlandhitmen':{t1:'#4a3220',t2:'#d9b64c'},
    'sussexstonemen':{t1:'#4a3220',t2:'#d9b64c'},
    'orlandovipers':{t1:'#0f5a3a',t2:'#9be08a'},
    'terminators':{t1:'#33363d',t2:'#c9ccd3'},
    'orangecountymadhatters':{t1:'#c9521c',t2:'#ffd27a'},
    'cincinnatistormtroopers':{t1:'#1d2233',t2:'#c8ccd6'}
  };
  function teamStyle(name){
    var k=teamKey(name), id;
    for(id in TEAMS){ if(teamKey(TEAMS[id].name)===k) return {t1:TEAMS[id].t1,t2:TEAMS[id].t2,logo:HOSTED+'assets/logos/'+TEAMS[id].slug+'.webp?v='+BLV}; }
    var h=HERITAGE[k]||{t1:'#2b3a46',t2:'#d8dde6'};
    return {t1:h.t1,t2:h.t2,logo:''};
  }
  function bannerCards(){
    return FINALS.slice().reverse().map(function(r,index){
      var s=teamStyle(r[1]);
      return '<article class="blx-banner'+(index===0?' blx-banner-current':'')+'" style="--b1:'+s.t1+';--b2:'+s.t2+'" title="'+esc(r[0]+' • '+r[1]+' over '+r[2])+'">'+
        '<span class="blx-banner-ring blx-banner-ring-l"></span><span class="blx-banner-ring blx-banner-ring-r"></span>'+
        '<div class="blx-banner-frame"><div class="blx-banner-body">'+
          '<div class="blx-banner-team">'+esc(r[1])+'</div>'+
          (s.logo?'<img class="blx-banner-crest" src="'+s.logo+'" alt="" loading="lazy">':'<div class="blx-banner-crest blx-banner-star">★</div>')+
          '<div class="blx-banner-league">BIG LEAGUE</div><div class="blx-banner-champ">CHAMPION</div>'+
          '<div class="blx-banner-year">'+r[0]+'</div>'+
        '</div></div></article>';
    }).join('');
  }
  function hallCards(){
    var logos=getLogoMap();
    /* the last ten finals, newest first, from the same FINALS table the ring race uses */
    var lastTen=FINALS.slice(-10).reverse().map(function(r){return {year:r[0],champ:r[1],runner:r[2]};});
    return lastTen.map(function(x,index){
      var logo=logos[teamKey(x.champ)]||'';
      return '<article class="blx-hof-card'+(index===0?' blx-hof-current':'')+'">'+
        '<div class="blx-hof-year">'+x.year+'</div>'+
        (logo?'<img class="blx-hof-logo" src="'+esc(logo)+'" alt="">':'<div class="blx-hof-logo blx-hof-logo-fallback">★</div>')+
        '<div class="blx-hof-champ">'+esc(x.champ)+'</div><div class="blx-hof-label">WORLD CHAMPION</div><div class="blx-hof-over">over</div><div class="blx-hof-runner">'+esc(x.runner)+'</div></article>';
    }).join('');
  }

  function buildLowerDashboard(){
    if(document.querySelector('.blx-dashboard')) return true;
    var c4=document.querySelector('#homepagecolumn4');
    if(!c4) return false;
    var anchor=c4.closest('table#homepagecolumns');
    if(!anchor||!anchor.parentNode) return false;
    var old=document.querySelector('.bl-lower-dashboard');
    if(old) old.remove();

    var game=getClosestMatchup();
    var gameText=game?game.a+' vs '+game.b+' — '+game.spread:'Week 1 • Five head-to-head matchups';
    var wrap=document.createElement('div');
    wrap.className='blx-dashboard';
    wrap.innerHTML=`
      <div class="blx-grid blx-three">
        <section class="blx-card"><div class="blx-title">Around the Big League</div><div class="blx-body">
          <div class="blx-news"><span class="blx-kicker">Defending Champs</span><div class="blx-main">Milwaukee Killer Pugs enter 2026 with the target on their backs.</div><div class="blx-sub">2025 Big League Champions</div></div>
          <div class="blx-news"><span class="blx-kicker">Game of the Week</span><div class="blx-main">${esc(gameText)}</div><div class="blx-sub">Closest current MFL matchup line</div></div>
          <div class="blx-news"><span class="blx-kicker">Trade Block</span><div class="blx-main">${esc(getTopic())}</div><div class="blx-sub">Latest message-board topic</div></div>
          <div class="blx-news"><span class="blx-kicker">Latest Move</span>${latestHtml()}</div>
        </div></section>
        <section class="blx-card blx-fa-card"><div class="blx-title">Top Free Agents</div><div class="blx-body">
          <div class="blx-fa-list"><div class="blx-sub">Loading free agents…</div></div>
          <div class="blx-actions"><a class="blx-btn" href="${BASE}/add_drop?L=${LEAGUE}">Add / Drop</a></div>
        </div></section>
        <section class="blx-card"><div class="blx-title">Big League Deadlines</div><div class="blx-body">
          <div class="blx-deadline"><span class="blx-kicker">Waivers</span><div class="blx-main">Wednesday for Thursday games • Saturday night for Sunday games.</div></div>
          <div class="blx-deadline"><span class="blx-kicker">Trade Deadline</span><div class="blx-main">Prior to kickoff of Week 11.</div></div>
          <div class="blx-deadline"><span class="blx-kicker">Postseason</span><div class="blx-main">Playoffs Week 15 • Championship Week 16.</div></div>
        </div></section>
      </div>
      <section class="blx-card blx-hof-feature"><div class="blx-hof-header"><div class="blx-hof-eyebrow">★ BIG LEAGUE LEGACY ★</div><div class="blx-hof-title">CHAMPIONSHIP BANNERS</div><div class="blx-hof-subtitle">${FINALS.length} WORLD CHAMPIONS • ${FINALS[0][0]}–${FINALS[FINALS.length-1][0]}</div></div><div class="blx-body"><div class="blx-banner-rod"></div><div class="blx-banner-grid">${bannerCards()}</div><div class="blx-hof-footer"><span>${FINALS.length} seasons. ${FINALS.length} banners. One Big League.</span><a class="blx-btn blx-hof-btn" href="${BASE}/home/${LEAGUE}#3">View Full Championship History</a></div></div></section>
      <section class="blx-card blx-count-feature"><div class="blx-title">Championship Count — 1990 to 2025</div><div class="blx-body"><div class="blx-trophies blx-ring-grid">${trophyRows()}</div><div class="blx-note">${ringNote(ringRace(null))}</div></div></section>`;
    anchor.insertAdjacentElement('afterend',wrap);
    fillFreeAgents(wrap.querySelector('.blx-fa-list'));
    return true;
  }

  /* ---- top free agents (2026-10-16, replaces the Injury Report card) ----
     playerScores W=YTD with STATUS=freeagent = season points in this league's scoring for
     players on no roster. Checked 10/16: 353 rows, the same 353 the unfiltered export flags
     isAvailable=1, and the top 10 all sit in the freeAgents export. Names from loadPlayers. */
  var FA_SHOW=8;
  function fillFreeAgents(box){
    if(!box) return;
    fetch(BASE+'/export?L='+LEAGUE+'&JSON=1&TYPE=playerScores&W=YTD&STATUS=freeagent',{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(j){
      var rows=(j.playerScores&&j.playerScores.playerScore)||[];
      if(!Array.isArray(rows)) rows=[rows];
      rows=rows.filter(function(p){return p.isAvailable!=='0';}).sort(function(a,b){return parseFloat(b.score||0)-parseFloat(a.score||0);}).slice(0,FA_SHOW);
      if(!rows.length){ box.innerHTML='<div class="blx-sub">No free agents with points yet.</div>'; return; }
      loadPlayers(function(map){
        box.innerHTML=rows.map(function(p,i){
          var info=(map[p.id]||'||').split('|');
          /* the name, not the row, is the link: browser extensions (FantasyPros) insert an icon
             right after each player link, and it has to land inside the name cell */
          return '<div class="blx-fa-row">'+
            '<span class="blx-fa-rank">'+(i+1)+'</span>'+
            '<span class="blx-fa-name"><a href="'+BASE+'/player?L='+LEAGUE+'&P='+esc(p.id)+'">'+esc(info[0]||('#'+p.id))+'</a><small>'+esc(info[2])+(info[1]?' · '+esc(info[1]):'')+'</small></span>'+
            '<span class="blx-fa-pts">'+parseFloat(p.score||0).toFixed(1)+'<small>pts</small></span></div>';
        }).join('')+'<div class="blx-sub blx-fa-note">Season points, players on no roster</div>';
      });
    }).catch(function(){ box.innerHTML='<div class="blx-sub">Free agents unavailable right now.</div>'; });
  }

  function makeQuickLinks(){
    var div=document.createElement('aside');
    div.className='blsn-quicklinks';
    div.innerHTML='<div class="blsn-panel-title">League Quick Links</div><div class="blsn-quicklinks-body">'+
      '<a class="blsn-quicklink" href="'+BASE+'/options?L='+LEAGUE+'&O=02"><i class="fas fa-football-ball"></i><span>Submit Lineup</span></a>'+
      '<a class="blsn-quicklink" href="'+BASE+'/options?L='+LEAGUE+'&O=07"><i class="fas fa-users"></i><span>View Rosters</span></a>'+
      '<a class="blsn-quicklink" href="'+BASE+'/options?L='+LEAGUE+'&O=05"><i class="fas fa-exchange-alt"></i><span>Make a Trade</span></a>'+
      '<a class="blsn-quicklink" href="'+BASE+'/add_drop?L='+LEAGUE+'"><i class="fas fa-clipboard-list"></i><span>Waivers</span></a>'+
      '<a class="blsn-quicklink" href="'+BASE+'/ajax_ls?L='+LEAGUE+'"><i class="fas fa-trophy"></i><span>Scoreboard</span></a>'+
      '<a class="blsn-quicklink" href="'+BASE+'/mb/board_show.pl?bid=202673086'+'"><i class="fas fa-comment"></i><span>League Talk</span></a>'+
      '</div>';
    return div;
  }

  function makeDeadlines(){
    var div=document.createElement('aside');
    div.className='blsn-deadlines';
    div.innerHTML='<div class="blsn-panel-title">▣ Big League Deadlines</div><div class="blsn-deadline-body">'+
      '<div class="blsn-deadline-row" data-dl="waiver"><div class="blsn-deadline-when">—</div><div class="blsn-deadline-date">—</div><div class="blsn-deadline-what">Waivers Process</div></div>'+
      '<div class="blsn-deadline-row" data-dl="tnf"><div class="blsn-deadline-when">—</div><div class="blsn-deadline-date">—</div><div class="blsn-deadline-what">TNF Lineup Deadline</div></div>'+
      '<div class="blsn-deadline-row" data-dl="sun"><div class="blsn-deadline-when">Sun</div><div class="blsn-deadline-date">—</div><div class="blsn-deadline-what">All Lineups Due</div></div>'+
      '<div class="blsn-deadline-row" data-dl="trade"><div class="blsn-deadline-when">Week 11</div><div class="blsn-deadline-date">—</div><div class="blsn-deadline-what">Trade Deadline</div></div>'+
      '<a class="blsn-calendar-btn" href="'+BASE+'/options?L='+LEAGUE+'&O=123">View Full Calendar</a>'+
      /* 2026-09-23: fills the space the matchups row leaves under the button.
         2026-09-25: the picture is now a waving Brewers flag (was the 09/20/26 "Never Forget" image)
         2026-10-04: the NLDS Game 1 graphic replaces the flag; startFlag stays below for the swap back
         2026-10-05: Game 2 final replaces Game 1
         2026-10-08: the Brewers "ADVANCE" graphic replaces Game 2
         2026-10-14: NLCS Game 2 final replaces ADVANCE
         2026-10-16: the Brewers' National League Champions celebration replaces Game 2 (landscape; the portrait class keeps the height cap)
         2026-10-27: World Series Game 3 final (MIL 10, TB 1, MIL leads 3-0) replaces the NL Champions celebration
         2026-10-29: the Brewers' 2026 World Series CHAMPS graphic replaces Game 3 */
      '<img class="blsn-deadline-pic blsn-portrait" src="'+HOSTED+'assets/ws-champs-2026.webp?v='+(window.BL_VERSION||'0')+'" alt="Milwaukee Brewers, 2026 World Series champions"></div>';
    fillDeadlines(div);
    return div;
  }

  /* ---- waving Brewers flag (2026-09-25) ----
     The flag image is drawn onto a canvas in 2px vertical strips, each shifted by a sine wave
     whose height grows with distance from the pole (the hoist edge stays put), and shaded by the
     wave's slope so the folds catch light. A pole with a gold ball stands at the left. Animates
     only while on screen and the tab is visible; reduced motion gets one still, rippled frame. */
  function startFlag(canvas){
    if(!canvas||!canvas.getContext) return;
    var img=new Image(), ctx=canvas.getContext('2d'), RATIO=440/600, t0=null, raf=0, visible=true;
    var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    img.src=HOSTED+'assets/brewers-flag.webp?v='+(window.BL_VERSION||'0');
    function size(){
      var w=Math.round((canvas.clientWidth||300)*(window.devicePixelRatio||1));
      if(w>0 && canvas.width!==w){ canvas.width=w; canvas.height=Math.round(w*RATIO); }
    }
    function draw(ms){
      size();
      var W=canvas.width, H=canvas.height, t=(ms||0)/1000;
      var poleX=W*.035, poleW=Math.max(3,W*.018), fx=poleX+poleW, fw=W-fx-W*.02, fh=fw*.6, fy=H*.07, amp=fh*.07;
      ctx.clearRect(0,0,W,H);
      /* pole and finial */
      var pg=ctx.createLinearGradient(poleX,0,poleX+poleW,0); pg.addColorStop(0,'#6b7a86'); pg.addColorStop(.45,'#e8eef2'); pg.addColorStop(1,'#56626c');
      ctx.fillStyle=pg; ctx.fillRect(poleX,fy*.55,poleW,H-fy*.55);
      var bg=ctx.createRadialGradient(poleX+poleW*.35,fy*.35,1,poleX+poleW/2,fy*.5,poleW*1.3); bg.addColorStop(0,'#fff3b0'); bg.addColorStop(.5,'#ffc52f'); bg.addColorStop(1,'#a87900');
      ctx.fillStyle=bg; ctx.beginPath(); ctx.arc(poleX+poleW/2,fy*.5,poleW*1.15,0,Math.PI*2); ctx.fill();
      if(!img.complete||!img.naturalWidth) return;
      /* cloth: strips of the image, shifted and shaded along the wave */
      var strip=Math.max(2,Math.round(W/300)), k=Math.PI*2/(fw*.55), sp=still?0:3.2;
      for(var x=0;x<fw;x+=strip){
        var grow=Math.min(1,x/(fw*.35))*.65+(x/fw)*.35, ph=k*x-sp*t;
        var dy=Math.sin(ph)*amp*grow, slope=Math.cos(ph)*grow;
        var sx=x/fw*img.naturalWidth, sw=strip/fw*img.naturalWidth;
        ctx.drawImage(img,sx,0,sw,img.naturalHeight,fx+x,fy+dy,strip+.6,fh);
        ctx.fillStyle=slope>0?'rgba(255,255,255,'+(slope*.16).toFixed(3)+')':'rgba(0,0,0,'+(-slope*.28).toFixed(3)+')';
        ctx.fillRect(fx+x,fy+dy,strip+.6,fh);
      }
    }
    function loop(ms){ if(t0===null) t0=ms; draw(ms-t0); raf=(visible&&!document.hidden&&!still)?requestAnimationFrame(loop):0; }
    function kick(){ if(!raf&&visible&&!document.hidden&&!still) raf=requestAnimationFrame(loop); }
    img.onload=function(){ draw(0); kick(); };
    if('IntersectionObserver' in window) new IntersectionObserver(function(es){ visible=es[0].isIntersecting; kick(); }).observe(canvas);
    document.addEventListener('visibilitychange',kick);
    window.addEventListener('resize',function(){ draw(0); });
    draw(0);
  }

  /* ---- deadlines from MFL, not hand-typed (2026-09-23) ----
     Waivers and the trade deadline come from the league calendar export. A WAIVER_BBID event
     repeats weekly `happens` times from start_time; checked against the waiver runs in the
     transaction log (5 of 5 on a calendar slot). The calendar needs a logged-in owner, so a
     visitor keeps the dashes and "Week 11". TNF and Sunday are the first kickoffs still ahead,
     from the NFL schedule the matchup caption already reads. All times Central. */
  function fillDeadlines(div){
    function put(key,when,date,what){
      var row=div.querySelector('[data-dl="'+key+'"]'); if(!row) return;
      row.children[0].textContent=when; row.children[1].textContent=date;
      if(what) row.children[2].textContent=what;
    }
    function fmt(ms,o){return new Intl.DateTimeFormat('en-US',Object.assign({timeZone:'America/Chicago'},o)).format(new Date(ms));}
    function day(ms){return fmt(ms,{weekday:'short'});}
    function date(ms){return fmt(ms,{month:'short',day:'numeric'});}
    function time(ms){return fmt(ms,{hour:'numeric',minute:'2-digit'})+' CT';}
    var now=Date.now();

    fetch(EXPORT+'calendar',{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(j){
      var ev=[].concat(j&&j.calendar&&j.calendar.event||[]), next=[], trade=null;
      ev.forEach(function(e){
        var t=parseInt(e.start_time,10)*1000; if(!t) return;
        if(e.type==='WAIVER_BBID'){ var n=parseInt(e.happens,10)||1; for(var i=0;i<n;i++) next.push(t+i*604800000); }
        if(e.type==='TRADE') trade=t;
      });
      next=next.filter(function(t){return t>now;}).sort(function(a,b){return a-b;});
      if(next.length) put('waiver',day(next[0]),date(next[0]),'Waivers Process · '+time(next[0]));
      if(trade) put('trade',trade>now?day(trade):'Closed',date(trade),'Trade Deadline'+(trade>now?' · '+time(trade):''));
    }).catch(function(){});

    if(!SCHED_P) SCHED_P=fetch('/fflnetdynamic'+YEAR+'/nfl_sched.json?r='+Math.floor(Date.now()/300000),{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});
    SCHED_P.then(function(j){
      var weeks=j&&j.fullNflSchedule&&j.fullNflSchedule.nflSchedule||[], firsts=[], sundays=[];
      weeks.forEach(function(w){
        var ks=(w.matchup||[]).map(function(m){return parseInt(m.kickoff,10)*1000;}).filter(function(n){return n>0;});
        if(!ks.length) return;
        firsts.push(Math.min.apply(null,ks));
        ks.forEach(function(k){ if(day(k)==='Sun') sundays.push(k); });
      });
      var tnf=firsts.filter(function(t){return t>now;}).sort(function(a,b){return a-b;})[0];
      var sun=sundays.filter(function(t){return t>now;}).sort(function(a,b){return a-b;})[0];
      if(tnf) put('tnf',day(tnf),date(tnf),(day(tnf)==='Thu'?'TNF':'First Game')+' Lineup Deadline · '+time(tnf));
      if(sun) put('sun','Sun',date(sun),'All Lineups Due · '+time(sun));
    });
  }

  /* ---- live scores in the WEEK N MATCHUPS table (2026-09-09) ----
     MFL's own matchup table (#next_weeks_fantasy_schedule) lists each game as two rows,
     away then home, with a Spread column. We add Record, Score and Status columns and a
     crest, from the export API (liveScoring + leagueStandings), refreshed every 30s while
     the tab is visible. Nothing is duplicated; the panel MFL already shows gets the data. */
  var EXPORT=BASE+'/export?L='+LEAGUE+'&JSON=1&TYPE=';
  function fmtScore(s){return parseFloat(s||'0').toFixed(2);}
  function renderMatchupTable(live,standings){
    /* MFL styles this table as stacked cards (every td is display:block), so no new cells:
       everything goes inline into the name cell, pushed to the right of the team name. */
    var table=document.querySelector('#next_weeks_fantasy_schedule'); if(!table) return;
    var recs={}; (standings&&standings.leagueStandings&&standings.leagueStandings.franchise||[]).forEach(function(f){recs[f.id]=f.h2hwlt||'';});
    var byId={}, pair={};
    (live&&live.liveScoring&&live.liveScoring.matchup||[]).forEach(function(mu){
      mu.franchise.forEach(function(f){byId[f.id]=f;});
      if(mu.franchise.length===2){pair[mu.franchise[0].id]=mu.franchise[1].id;pair[mu.franchise[1].id]=mu.franchise[0].id;}
    });
    var anyLive=false, allFinal=true, any=false;
    Array.from(table.querySelectorAll('tr')).forEach(function(tr){
      var a=tr.querySelector('a[class*="franchise_"]'); if(!a) return;
      var m=a.className.match(/franchise_(\d{4})/); if(!m) return;
      var id=m[1], f=byId[id], t=TEAMS[id], opp=byId[pair[id]], td=a.closest('td');
      any=true;
      td.classList.add('bl-mu-cell');
      var meta=td.querySelector('.bl-mu-meta');
      if(!meta){meta=document.createElement('span');meta.className='bl-mu-meta';meta.innerHTML='<span class="bl-mu-rec"></span><b class="bl-mu-score"></b><span class="bl-mu-state"></span>';td.appendChild(meta);}
      meta.querySelector('.bl-mu-rec').textContent=recs[id]||'';
      var sc=meta.querySelector('.bl-mu-score'), st=meta.querySelector('.bl-mu-state');
      if(!f){sc.textContent='';st.textContent='';return;}
      var mine=parseFloat(f.score||0), theirs=opp?parseFloat(opp.score||0):0;
      var isLive=+f.playersCurrentlyPlaying>0||(opp&&+opp.playersCurrentlyPlaying>0);
      /* a team with no lineup submitted yet reports 0 to play and 0 playing, exactly like a
         finished team (seen Wed 09/16 before Week 2 kickoff). A real final has points on at
         least one side; a 0.00 / 0.00 pairing with nobody to play is two empty lineups. */
      var noLineup=+f.playersYetToPlay===0&&+f.playersCurrentlyPlaying===0&&mine===0;
      var done=+f.playersYetToPlay===0&&+f.playersCurrentlyPlaying===0&&(!opp||(+opp.playersYetToPlay===0&&+opp.playersCurrentlyPlaying===0))&&(mine>0||theirs>0);
      if(isLive) anyLive=true; if(!done) allFinal=false;
      sc.textContent=fmtScore(f.score);
      sc.classList.toggle('bl-mu-lead',mine>theirs&&(isLive||done||mine>0));
      st.textContent=done?'FINAL':(+f.playersCurrentlyPlaying>0?f.playersCurrentlyPlaying+' playing':noLineup?'no lineup':f.playersYetToPlay+' to play');
      st.className='bl-mu-state'+(done?' bl-mu-final':isLive?' bl-mu-live':'');
      tr.classList.toggle('bl-mu-row-live',!!isLive);
    });
    if(!any) return;
    var capWrap=table.querySelector('caption span[data-blsn-caption]');
    if(capWrap&&!capWrap.querySelector('.bl-mu-livebtn')){
      var btn=document.createElement('a'); btn.className='bl-mu-livebtn'; btn.href=BASE+'/ajax_ls?L='+LEAGUE; btn.textContent='LIVE SCORING';
      var first=capWrap.querySelector('strong'); if(first) first.insertAdjacentElement('afterend',btn); else capWrap.appendChild(btn);
    }
    var cap=table.querySelector('caption span strong:last-child');
    if(cap){
      if(!cap.getAttribute('data-bl-orig')) cap.setAttribute('data-bl-orig',cap.textContent);
      var d=new Date(), stamp=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
      cap.innerHTML=(anyLive?'<span class="bl-mu-livedot">● LIVE</span> ':allFinal?'FINAL • ':'')+esc(cap.getAttribute('data-bl-orig'))+' <span class="bl-mu-stamp">as of '+stamp+'</span>';
    }
  }
  /* ---- touchdown ticker (v3, 2026-09-11) ----
     Source: MFL's own live stats feed, the file its Live Scoring page reads:
       /fflnetdynamic<year>/live_stats_<WW>.txt   (same origin, needs the browser's session)
     One line per NFL player: "15698|#P 3|PS 39,2,15|PY 205|...". The TD codes and their
     length lists are exact:  #P / PS = passing TDs,  #R / RS = rushing,  #C / RC = receiving.
     Every 30s the lists for each Big League starter are compared with the stored lists; a
     longer list means new TDs, one event per new entry with its real yardage. Handles MFL
     delivering a whole drive at once (the 2026-09-10 "65 YD RUSH" that was really 5).
     First sighting of a player whose game is in progress backfills what he already has,
     so a tab opened at halftime still lists the first-half scores. Players whose game is
     already final on first sighting are stored silently. */
  var TD_PLAYERS=null;
  function tdStore(week){try{return JSON.parse(localStorage.getItem('bl_td3_'+YEAR+'_'+week)||'{}');}catch(e){return {};}}
  function tdSave(week,st){try{localStorage.setItem('bl_td3_'+YEAR+'_'+week,JSON.stringify(st));}catch(e){}}
  function loadPlayers(cb){
    if(TD_PLAYERS) return cb(TD_PLAYERS);
    try{var c=localStorage.getItem('bl_players2_'+YEAR); if(c){TD_PLAYERS=JSON.parse(c); return cb(TD_PLAYERS);}}catch(e){}
    fetch(EXPORT+'players&DETAILS=0',{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(j){
      var map={}; (j.players&&j.players.player||[]).forEach(function(p){var n=String(p.name||''),c=n.indexOf(', ');if(c>0) n=n.slice(c+2)+' '+n.slice(0,c);map[p.id]=n+'|'+(p.team||'')+'|'+(p.position||'');});
      TD_PLAYERS=map; try{localStorage.setItem('bl_players2_'+YEAR,JSON.stringify(map));}catch(e){} cb(map);
    }).catch(function(){cb({});});
  }
  /* live_stats line -> {P:[yds],R:[yds],C:[yds]} */
  function parseStatLine(line){
    var out={P:[],R:[],C:[]}, f=line.split('|');
    for(var k=1;k<f.length;k++){
      var sp=f[k].indexOf(' '); if(sp<0) continue;
      var code=f[k].slice(0,sp), val=f[k].slice(sp+1);
      if(code==='PS') out.P=val.split(',').map(Number).filter(function(n){return !isNaN(n);});
      else if(code==='RS') out.R=val.split(',').map(Number).filter(function(n){return !isNaN(n);});
      else if(code==='RC') out.C=val.split(',').map(Number).filter(function(n){return !isNaN(n);});
    }
    return out;
  }
  function parseLiveStats(text){
    var map={};
    String(text||'').split(/\r?\n/).forEach(function(line){
      var bar=line.indexOf('|'); if(bar<=0) return;
      var id=line.slice(0,bar); if(!/^\d+$/.test(id)) return;
      if(line.indexOf('|#P ')<0&&line.indexOf('|#R ')<0&&line.indexOf('|#C ')<0) return;
      map[id]=parseStatLine(line);
    });
    return map;
  }
  var TD_TYPE={P:'PASS',R:'RUSH',C:'REC'};
  function fetchLiveStats(week){
    var ww=('0'+week).slice(-2);
    return fetch('/fflnetdynamic'+YEAR+'/live_stats_'+ww+'.txt?RANDOM='+Date.now(),{credentials:'same-origin'}).then(function(r){return r.ok?r.text():'';}).catch(function(){return '';});
  }
  window.BL_TD_TEST=function(pid,week){return fetchLiveStats(week||'1').then(function(t){var m=parseLiveStats(t);return pid?m[pid]:Object.keys(m).length;});};
  var TD_BUSY=false;
  function tickTds(live){
    var ls=live&&live.liveScoring; if(!ls||!ls.matchup) return;
    if(TD_BUSY) return; TD_BUSY=true;
    var week=ls.week;
    fetchLiveStats(week).then(function(text){
      var stats=parseLiveStats(text);
      if(!Object.keys(stats).length){TD_BUSY=false;return;}
      loadPlayers(function(map){
        var st=tdStore(week); st.lists=st.lists||{}; st.events=st.events||[];
        var fresh=[];
        ls.matchup.forEach(function(mu){mu.franchise.forEach(function(f){
          var fscore=parseFloat(f.score||0);
          (f.players&&f.players.player||[]).forEach(function(p){
            if(p.status!=='starter') return;
            var now=stats[p.id]; if(!now) return;
            var before=st.lists[p.id];
            var gsr=+p.gameSecondsRemaining, inProgress=gsr>0&&gsr<3600;
            if(!before){
              /* first sighting: backfill a game in progress, store a finished or unstarted one quietly */
              if(inProgress){ ['P','R','C'].forEach(function(k){now[k].forEach(function(y){fresh.push({pid:p.id,fid:f.id,type:k,yds:y,team:fscore});});}); }
            }else{
              ['P','R','C'].forEach(function(k){
                var b=before[k]||[], n=now[k]||[];
                for(var x=b.length;x<n.length;x++) fresh.push({pid:p.id,fid:f.id,type:k,yds:n[x],team:fscore});
              });
            }
            st.lists[p.id]=now;
          });
        });});
        fresh.forEach(function(e){
          var info=(map[e.pid]||'||').split('|');
          st.events.push({t:Date.now(),pid:e.pid,fid:e.fid,name:info[0]||('#'+e.pid),nfl:info[1]||'',pos:info[2]||'',kind:TD_TYPE[e.type],yds:e.yds,sure:true,team:e.team});
        });
        st.events=st.events.slice(-200);
        var cur=tdStore(week); cur.lists=Object.assign(cur.lists||{},st.lists);
        cur.events=(cur.events||[]).concat(st.events.slice((cur.events||[]).length)).slice(-200);
        tdSave(week,cur); renderTdTicker(week,cur); TD_BUSY=false;
      });
    }).catch(function(){TD_BUSY=false;});
  }
  function renderTdTicker(week,st){
    var table=document.querySelector('#next_weeks_fantasy_schedule'); if(!table) return;
    var host=table.parentNode; var tk=host.querySelector('.bl-td-ticker');
    if(!tk){tk=document.createElement('div');tk.className='bl-td-ticker';tk.innerHTML='<span class="bl-td-label">TD TICKER</span><div class="bl-td-track"><div class="bl-td-run"></div></div>';host.insertBefore(tk,table);}
    var today=new Date().toDateString();
    var evs=(st.events||[]).filter(function(e){return new Date(e.t).toDateString()===today;}).slice().reverse();
    var run=tk.querySelector('.bl-td-run');
    if(!evs.length){tk.classList.add('bl-td-empty');run.innerHTML='<span class="bl-td-item bl-td-none">No touchdowns yet today • Week '+esc(week)+'</span>';return;}
    tk.classList.remove('bl-td-empty');
    var items=evs.map(function(e){
      var t=TEAMS[e.fid], when=new Date(e.t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
      /* "JUSTIN JEFFERSON 30 YD REC" - crest, name, TD length when known, type */
      return '<span class="bl-td-item'+(e.sure?'':' bl-td-maybe')+'" title="'+esc((t?t.name+' ':'')+(e.nfl?e.nfl+' '+e.pos+' ':'')+when)+'">'+
        (t?'<img src="'+HOSTED+'assets/logos/'+t.slug+'.webp?v='+BLV+'" alt="">':'')+
        '<b>'+esc(e.name)+'</b> <em>'+(e.yds!=null&&e.yds>0?e.yds+' YD ':'')+esc(e.kind)+(e.kind==='TD'?'':' TD')+'</em></span>';
    }).join('<span class="bl-td-sep">◆</span>');
    run.innerHTML=items+'<span class="bl-td-sep">◆</span>'+items; /* doubled so the loop is seamless */
    run.style.animationDuration=Math.max(18,evs.length*6)+'s';
  }
  window.BL_TD_DEBUG=function(list){ /* console hook: BL_TD_DEBUG([{name,nfl,pos,kind,fid,team}]) previews events */
    var st=tdStore('dbg'); st.events=(list||[]).map(function(e){return {t:Date.now(),pid:'0',fid:e.fid||'0002',kind:e.kind||'REC',yds:e.yds==null?null:e.yds,sure:e.sure!==false,pts:0,team:e.team||0,name:e.name||'Test Player',nfl:e.nfl||'',pos:e.pos||''};});
    renderTdTicker('dbg',st);
  };
  /* console demo: BL_DEMO() paints five touchdowns and a live-looking Week 1 into the
     matchup cards and stops the real poll so it stays. Refresh to go back to live data.
     Pass BL_DEMO(false) to leave the poll running. */
  window.BL_DEMO=function(stopPoll){
    if(stopPoll!==false && window.__blScoreTimer){clearInterval(window.__blScoreTimer);window.__blScoreTimer=null;}
    function f(id,score,left,playing,home){return {id:id,score:String(score),playersYetToPlay:String(left),playersCurrentlyPlaying:String(playing),isHome:home?'1':'0'};}
    var fake={liveScoring:{week:'1',matchup:[
      {franchise:[f('0001',78.40,3,2,false),f('0009',91.15,2,1,true)]},
      {franchise:[f('0004',112.30,0,0,false),f('0002',129.85,0,0,true)]},
      {franchise:[f('0008',44.60,5,1,false),f('0007',51.20,4,2,true)]},
      {franchise:[f('0003',88.05,2,2,false),f('0010',60.30,3,1,true)]},
      {franchise:[f('0006',0,9,0,false),f('0005',0,9,0,true)]}
    ]}};
    var st={leagueStandings:{franchise:['0001','0002','0003','0004','0005','0006','0007','0008','0009','0010'].map(function(id){return {id:id,h2hwlt:'0-0-0'};})}};
    renderMatchupTable(fake,st);
    window.BL_TD_DEBUG([
      {name:"Ja'Marr Chase",kind:'REC',yds:12,fid:'0008'},
      {name:'Jalen Hurts',kind:'RUSH',yds:1,fid:'0001'},
      {name:'Bijan Robinson',kind:'RUSH',yds:44,fid:'0004'},
      {name:'Josh Allen',kind:'PASS',yds:18,fid:'0010'},
      {name:'Justin Jefferson',kind:'REC',yds:30,fid:'0002'}
    ]);
    return 'demo painted; refresh the page to return to live data';
  };
  /* ---- Team of the Week (2026-09-10) ----
     Once a week is complete, the photo callout becomes the highest-scoring team's panel:
     their player art, crest, name in the 3D treatment, the score and who they beat. Before
     Week 1 is final it stays the generic "It's go time" callout. Data: liveScoring for the
     previous week (final when nobody is playing or yet to play). Console preview:
     BL_TOW_DEBUG('0003', 1, 142.35, 'Bristol Steampunks', 112.3) */
  function renderTeamOfWeek(fid,week,pts,oppName,oppPts,record){
    var side=document.querySelector('.blsn-callout-side'), t=TEAMS[fid]; if(!side||!t) return false;
    side.classList.add('blsn-tow'); side.setAttribute('data-tow',t.slug); /* per-team art nudges in hero.css */
    side.style.setProperty('--t1',t.t1); side.style.setProperty('--t2',t.t2);
    side.style.backgroundImage='none';
    var art=side.querySelector('.blsn-tow-art');
    if(!art){art=document.createElement('img');art.className='blsn-tow-art';art.alt='';side.insertBefore(art,side.firstChild);}
    art.onload=function(){side.classList.toggle('blsn-tow-tall',art.naturalWidth/art.naturalHeight<0.5);};
    art.src=HOSTED+'assets/players/'+t.slug+'.webp?v='+BLV;
    var copy=side.querySelector('.blsn-tow-copy');
    if(!copy){copy=document.createElement('div');copy.className='blsn-tow-copy';var q=side.querySelector('.blsn-callout-quote');side.insertBefore(copy,q||side.firstChild);}
    copy.innerHTML=
      '<div class="blsn-tow-eyebrow">★ TEAM OF THE WEEK • WEEK '+esc(week)+' ★</div>'+
      '<div class="blsn-tow-namerow"><img class="blsn-tow-crest" src="'+HOSTED+'assets/logos/'+t.slug+'.webp?v='+BLV+'" alt="">'+
      '<h2 class="blsn-tow-name" data-text="'+esc(t.name)+'">'+esc(t.name)+'</h2></div>'+
      '<div class="blsn-tow-score"><b>'+(+pts).toFixed(2)+'</b><small>PTS</small>'+(oppName?'<span>def. '+esc(oppName)+' '+(+oppPts).toFixed(2)+'</span>':'')+'</div>'+
      (record?(record.fid===fid&&record.week===week
        ?'<div class="blsn-tow-record blsn-tow-record-new">★ NEW SEASON HIGH</div>'
        :'<div class="blsn-tow-record">SEASON HIGH <b>'+esc((TEAMS[record.fid]||{}).name||'')+'</b> '+(+record.pts).toFixed(2)+' <small>WK '+esc(record.week)+'</small></div>'):'');
    return true;
  }
  /* highest single-week score of the season so far: liveScoring per completed week,
     cached in localStorage since a finished week never changes */
  function weekScores(w,cb){
    var key='bl_wk_'+YEAR+'_'+w, c=null; try{c=JSON.parse(localStorage.getItem(key)||'null');}catch(e){}
    if(c) return cb(c);
    fetch(EXPORT+'liveScoring&W='+w,{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(j){
      var out=[], done=true; (j.liveScoring&&j.liveScoring.matchup||[]).forEach(function(mu){mu.franchise.forEach(function(f){
        if(+f.playersYetToPlay>0||+f.playersCurrentlyPlaying>0) done=false; out.push({fid:f.id,pts:parseFloat(f.score||0)});});});
      if(done&&out.length){try{localStorage.setItem(key,JSON.stringify(out));}catch(e){}}
      cb(done?out:null);
    }).catch(function(){cb(null);});
  }
  function seasonHigh(lastWeek,cb){
    var best=null, pending=lastWeek;
    if(lastWeek<1) return cb(null);
    for(var w=1;w<=lastWeek;w++)(function(w){weekScores(w,function(list){
      (list||[]).forEach(function(x){if(!best||x.pts>best.pts) best={fid:x.fid,pts:x.pts,week:w};});
      if(--pending===0) cb(best);
    });})(w);
  }
  function buildTeamOfWeek(){
    if(!document.querySelector('.blsn-callout-side')) return false;
    fetch(EXPORT+'liveScoring',{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(cur){
      var wk=parseInt(cur.liveScoring&&cur.liveScoring.week||'1',10);
      function tryWeek(w){
        if(w<1) return;
        fetch(EXPORT+'liveScoring&W='+w,{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(j){
          var mus=j.liveScoring&&j.liveScoring.matchup||[]; if(!mus.length) return;
          var done=true, best=null;
          mus.forEach(function(mu){mu.franchise.forEach(function(f){
            if(+f.playersYetToPlay>0||+f.playersCurrentlyPlaying>0) done=false;
            var s=parseFloat(f.score||0);
            if(!best||s>best.pts){var opp=mu.franchise.filter(function(x){return x.id!==f.id;})[0];best={fid:f.id,pts:s,opp:opp?TEAMS[opp.id]&&TEAMS[opp.id].name:'',oppPts:opp?parseFloat(opp.score||0):0};}
          });});
          if(!done||!best||best.pts<=0){ if(w===wk) tryWeek(w-1); return; }
          seasonHigh(w,function(rec){renderTeamOfWeek(best.fid,w,best.pts,best.opp,best.oppPts,rec);});
        }).catch(function(){});
      }
      /* the current week if it is already final (Tuesday onward), else the one before */
      tryWeek(wk);
    }).catch(function(){});
    return true;
  }
  window.BL_TOW_DEBUG=function(fid,week,pts,opp,oppPts,rec){return renderTeamOfWeek(fid||'0003',week||1,pts||142.35,opp||'Bristol Steampunks',oppPts||112.3,rec===undefined?{fid:'0002',pts:151.8,week:1}:rec);};
  /* ---- Week in Review (2026-09-10) ----
     A card under the matchups once the previous week is final: high score, player of the
     week, closest game, biggest blowout, low score. Data is liveScoring for that week with
     DETAILS=1 (franchise scores plus every player's points); names from the players export.
     Console preview: BL_REVIEW_DEBUG() */
  function crestImg(fid,cls){var t=TEAMS[fid];return t?'<img class="'+(cls||'blx-rv-crest')+'" src="'+HOSTED+'assets/logos/'+t.slug+'.webp?v='+BLV+'" alt="">':'';}
  function teamName(fid){return TEAMS[fid]?TEAMS[fid].name:('Team '+fid);}
  function renderReview(week,d){
    var host=document.querySelector('.blsn-playoff-quote')||document.querySelector('.blsn-matchups-row'); if(!host) return false;
    var sec=document.querySelector('.blx-review');
    if(!sec){sec=document.createElement('section');sec.className='blx-card blx-review';host.insertAdjacentElement('afterend',sec);}
    function tile(label,fids,big,cap,cls){
      return '<div class="blx-rv-tile '+(cls||'')+'"><div class="blx-rv-label">'+label+'</div><div class="blx-rv-crests">'+fids.map(function(f){return crestImg(f);}).join('')+'</div><div class="blx-rv-big">'+big+'</div><div class="blx-rv-cap">'+cap+'</div></div>';
    }
    sec.innerHTML='<div class="blx-rv-head"><span>WEEK '+esc(week)+' IN REVIEW</span><small>'+esc(d.games)+' games • '+esc(d.total.toFixed(2))+' total points</small></div><div class="blx-rv-grid">'+
      tile('HIGH SCORE',[d.high.fid],d.high.pts.toFixed(2),esc(teamName(d.high.fid)),'blx-rv-gold')+
      (d.player?tile('PLAYER OF THE WEEK',[d.player.fid],d.player.pts.toFixed(2),'<b>'+esc(d.player.name)+'</b> '+esc(d.player.nfl+' '+d.player.pos)+'<br>'+esc(teamName(d.player.fid))):'')+
      tile('CLOSEST GAME',[d.close.w,d.close.l],'by '+d.close.margin.toFixed(2),esc(teamName(d.close.w))+' '+d.close.wp.toFixed(2)+'<br>'+esc(teamName(d.close.l))+' '+d.close.lp.toFixed(2))+
      tile('BIGGEST BLOWOUT',[d.blow.w,d.blow.l],'by '+d.blow.margin.toFixed(2),esc(teamName(d.blow.w))+' '+d.blow.wp.toFixed(2)+'<br>'+esc(teamName(d.blow.l))+' '+d.blow.lp.toFixed(2))+
      tile('LOW SCORE',[d.low.fid],d.low.pts.toFixed(2),esc(teamName(d.low.fid)),'blx-rv-cold')+
      '</div>';
    return true;
  }
  function summarizeWeek(j,map){
    var mus=j.liveScoring&&j.liveScoring.matchup||[]; if(!mus.length) return null;
    var d={games:mus.length,total:0,high:null,low:null,close:null,blow:null,player:null}, done=true;
    mus.forEach(function(mu){
      var fr=mu.franchise; fr.forEach(function(f){
        if(+f.playersYetToPlay>0||+f.playersCurrentlyPlaying>0) done=false;
        var s=parseFloat(f.score||0); d.total+=s;
        if(!d.high||s>d.high.pts) d.high={fid:f.id,pts:s};
        if(!d.low||s<d.low.pts) d.low={fid:f.id,pts:s};
        (f.players&&f.players.player||[]).forEach(function(p){
          if(p.status!=='starter') return; var ps=parseFloat(p.score||0);
          if(!d.player||ps>d.player.pts){var info=(map[p.id]||'||').split('|');d.player={fid:f.id,pid:p.id,pts:ps,name:info[0]||('#'+p.id),nfl:info[1]||'',pos:info[2]||''};}
        });
      });
      if(fr.length===2){
        var a=parseFloat(fr[0].score||0), b=parseFloat(fr[1].score||0), w=a>=b?fr[0]:fr[1], l=a>=b?fr[1]:fr[0], m=Math.abs(a-b);
        var g={w:w.id,l:l.id,wp:Math.max(a,b),lp:Math.min(a,b),margin:m};
        if(!d.close||m<d.close.margin) d.close=g;
        if(!d.blow||m>d.blow.margin) d.blow=g;
      }
    });
    return done&&d.total>0?d:null;
  }
  function buildWeekReview(){
    fetch(EXPORT+'liveScoring',{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(cur){
      var wk=parseInt(cur.liveScoring&&cur.liveScoring.week||'1',10);
      loadPlayers(function(map){
        function tryWeek(w){
          if(w<1) return;
          fetch(EXPORT+'liveScoring&W='+w+'&DETAILS=1',{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(j){
            var d=summarizeWeek(j,map);
            if(!d){ if(w===wk) tryWeek(w-1); return; }
            renderReview(w,d);
          }).catch(function(){});
        }
        tryWeek(wk);
      });
    }).catch(function(){});
  }
  window.BL_REVIEW_DEBUG=function(){
    return renderReview(1,{games:5,total:1042.55,high:{fid:'0003',pts:142.35},low:{fid:'0006',pts:71.2},
      close:{w:'0002',l:'0004',wp:118.4,lp:116.9,margin:1.5},blow:{w:'0003',l:'0010',wp:142.35,lp:88.05,margin:54.3},
      player:{fid:'0002',pid:'0',pts:34.6,name:'Justin Jefferson',nfl:'MIN',pos:'WR'}});
  };
  /* ---- Playoff bracket (2026-12-19) ----
     A card directly under the matchups: AFC #1 vs AFC #2 and NFC #1 vs NFC #2 in Week 16,
     the winners in the Big League Championship in Week 17 (league rules). PLAYOFFS is set by
     hand: a seat is a franchise id once clinched, or the list of teams still alive for it.
     Records and points come from leagueStandings, so they stay current. PLAYOFFS=null takes
     the card down. Console preview: BL_BRACKET_DEBUG() */
  var PLAYOFFS={
    afc:{seats:[{seed:1,fid:'0008'},{seed:2,alive:['0006','0005'],sub:'Decided in Week 15'}],
         note:'Kansas City is in with a win or a Delafield loss. Delafield needs a win and a Kansas City loss.'},
    nfc:{seats:[{seed:1,fid:'0007'},{seed:2,fid:'0009'}],
         note:'Season series split 1-1: Jersey in Week 4, Brooklyn in Week 9.'}
  };
  function bracketSeat(s,recs){
    var seed='<span class="blx-bk-seed">#'+s.seed+'</span>';
    if(s.fid){
      var r=recs[s.fid]||{};
      return '<div class="blx-bk-team">'+seed+crestImg(s.fid,'blx-bk-crest')+
        '<div class="blx-bk-who"><b>'+esc(teamName(s.fid))+'</b><small>'+esc([r.wl,r.pf?r.pf+' PF':''].filter(Boolean).join(' • '))+'</small></div>'+
        '<span class="blx-bk-tag">Clinched</span></div>';
    }
    var alive=s.alive||[];
    return '<div class="blx-bk-team blx-bk-open">'+seed+
      '<span class="blx-bk-duo">'+alive.map(function(f){return crestImg(f,'blx-bk-crest');}).join('')+'</span>'+
      '<div class="blx-bk-who"><b>'+alive.map(function(f){return esc(teamName(f));}).join(' <i>or</i> ')+'</b><small>'+esc(s.sub||'')+'</small></div>'+
      '<span class="blx-bk-tag blx-bk-tag-open">Open</span></div>';
  }
  function renderBracket(standings){
    if(!PLAYOFFS) return false;
    var host=document.querySelector('.blsn-matchups-row'); if(!host) return false;
    var recs={}; (standings&&standings.leagueStandings&&standings.leagueStandings.franchise||[]).forEach(function(f){
      var pf=parseFloat(f.pf);
      recs[f.id]={wl:String(f.h2hwlt||'').replace(/-0$/,''),pf:isNaN(pf)?'':pf.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})};
    });
    function game(key,label){
      var g=PLAYOFFS[key];
      return '<div class="blx-bk-game blx-bk-'+key+'"><div class="blx-bk-conf"><b>'+label+'</b><small>Championship • Week 16</small></div>'+
        bracketSeat(g.seats[0],recs)+'<div class="blx-bk-vs">vs</div>'+bracketSeat(g.seats[1],recs)+
        (g.note?'<p class="blx-bk-note">'+esc(g.note)+'</p>':'')+'</div>';
    }
    var sec=document.querySelector('.blx-bracket');
    if(!sec){sec=document.createElement('section');sec.className='blx-card blx-bracket';host.insertAdjacentElement('afterend',sec);}
    sec.innerHTML='<div class="blx-rv-head"><span>'+YEAR+' PLAYOFF BRACKET</span><small>Top two in each division • champions meet in Week 17</small></div>'+
      '<div class="blx-bk-grid">'+game('afc','AFC')+
      '<div class="blx-bk-final"><img src="'+HOSTED+'assets/trophies/big-league-trophy.webp?v='+BLV+'" alt="">'+
        '<b>Big League Championship</b><small>Week 17</small>'+
        '<span class="blx-bk-slot">AFC Champion</span><i>vs</i><span class="blx-bk-slot">NFC Champion</span></div>'+
      game('nfc','NFC')+'</div>';
    return true;
  }
  function buildBracket(){
    if(!PLAYOFFS) return;
    fetch(EXPORT+'leagueStandings',{credentials:'same-origin'}).then(function(r){return r.json();}).catch(function(){return null;}).then(renderBracket);
  }
  window.BL_BRACKET_DEBUG=function(){return renderBracket(null);};
  /* ---- which week is the matchup table? (2026-09-16) ----
     MFL's caption reads "Week N Head-To-Head Matchups" and MFL flips it to the next week on
     its own (Wed 09/16 03:55 CT it already said Week 2 while the liveScoring export, asked
     without W, still answered week 1). Read N from the caption once, before we clear it,
     and ask liveScoring for THAT week, so Week 1 finals never get stamped on Week 2 pairings. */
  var TABLE_WEEK=null;
  function tableWeek(){
    if(TABLE_WEEK) return TABLE_WEEK;
    var span=document.querySelector('#next_weeks_fantasy_schedule caption span'); if(!span) return null;
    var w=span.getAttribute('data-blsn-week');
    if(!w){var m=/Week\s+(\d+)/i.exec(span.textContent||''); if(m){w=m[1]; span.setAttribute('data-blsn-week',w);}}
    if(w) TABLE_WEEK=w;
    return TABLE_WEEK;
  }
  /* "SEP 17 – SEP 21" for a week, from the same season file the kickoff clock reads */
  var SCHED_P=null;
  function weekRange(week,cb){
    if(!week) return cb('');
    if(!SCHED_P) SCHED_P=fetch('/fflnetdynamic'+YEAR+'/nfl_sched.json?r='+Math.floor(Date.now()/300000),{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});
    SCHED_P.then(function(j){
      var weeks=j&&j.fullNflSchedule&&j.fullNflSchedule.nflSchedule||[];
      var wk=weeks.filter(function(x){return String(x.week)===String(week);})[0]; if(!wk) return cb('');
      var ks=(wk.matchup||[]).map(function(m){return parseInt(m.kickoff,10)*1000;}).filter(function(n){return n>0;}); if(!ks.length) return cb('');
      var f=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric'});
      cb((f.format(new Date(Math.min.apply(null,ks)))+' – '+f.format(new Date(Math.max.apply(null,ks)))).toUpperCase());
    });
  }
  function loadScores(){
    if(!document.querySelector('#next_weeks_fantasy_schedule')) return;
    var wk=tableWeek();
    Promise.all([
      fetch(EXPORT+'liveScoring&DETAILS=1'+(wk?'&W='+wk:''),{credentials:'same-origin'}).then(function(r){return r.json();}),
      fetch(EXPORT+'leagueStandings',{credentials:'same-origin'}).then(function(r){return r.json();}).catch(function(){return null;})
    ]).then(function(res){renderMatchupTable(res[0],res[1]);try{tickTds(res[0]);}catch(e){}}).catch(function(){});
  }
  function startScores(){
    loadScores();
    if(window.__blScoreTimer) clearInterval(window.__blScoreTimer);
    window.__blScoreTimer=setInterval(loadScores,30000); /* background tabs too: browsers slow the timer to about once a minute there, which is still fine for the TD log */
  }
  function findChampionAnchor(){
    var nodes=Array.from(document.querySelectorAll('#tabcontent0 div,#tabcontent0 table,#tabcontent0 td'));
    var matches=nodes.filter(function(el){
      if(el.closest('.blx-dashboard')) return false;
      var t=clean(el.textContent).toUpperCase();
      return t.indexOf('MILWAUKEE KILLER PUGS')>=0 && (t.indexOf('DEFENDING')>=0 || t.indexOf('36')>=0) && t.length<900;
    });
    if(!matches.length) return null;
    matches.sort(function(a,b){return clean(a.textContent).length-clean(b.textContent).length;});
    var el=matches[0];
    return el.closest('.mobile-wrap')||el;
  }

  function applySportsNetworkLayout(){
    if(document.body) document.body.classList.add('blsn-mode');
    if(document.querySelector('.blsn-hero-grid')) return true;

    var champ=findChampionAnchor();
    var matchup=document.querySelector('#next_weeks_fantasy_schedule');
    var standings=document.querySelector('#standings');
    var power=document.querySelector('#power_rank');
    var transactions=document.querySelector('#transactions');
    var dashboard=document.querySelector('.blx-dashboard');
    if(!matchup||!standings||!power||!transactions||!dashboard) return false;

    if(champ && champ.parentNode){
      var hero=document.createElement('div');
      hero.className='blsn-hero-grid';
      champ.parentNode.insertBefore(hero,champ);
      var main=document.createElement('div');
      main.className='blsn-hero-main';
      hero.appendChild(main);
      main.appendChild(champ);
      hero.appendChild(makeQuickLinks());
    }

    var matchWrap=matchup.closest('.mobile-wrap')||matchup;
    if(matchWrap.parentNode){
      var mr=document.createElement('div');
      mr.className='blsn-matchups-row';
      matchWrap.parentNode.insertBefore(mr,matchWrap);
      var mm=document.createElement('div');
      mm.className='blsn-matchups-main';
      mr.appendChild(mm);
      mm.appendChild(matchWrap);
      mr.appendChild(makeDeadlines());
      var quote=document.createElement('div');
      quote.className='blsn-playoff-quote';
      quote.textContent='“Every week feels like the playoffs.”';
      mr.insertAdjacentElement('afterend',quote);
      startScores();
      setTimeout(buildTeamOfWeek,800); /* after v8's hero pass has built the callout */
      setTimeout(buildWeekReview,900);
      buildBracket();
    }

    var standWrap=standings.closest('.mobile-wrap')||standings;
    var powerWrap=power.closest('.mobile-wrap')||power;
    if(standWrap.parentNode){
      var sp=document.createElement('div');
      sp.className='blsn-standings-power';
      standWrap.parentNode.insertBefore(sp,standWrap);
      var sm=document.createElement('div');
      sm.className='blsn-standings-main';
      sp.appendChild(sm);
      sm.appendChild(standWrap);
      var pm=document.createElement('div');
      pm.className='blsn-power-main';
      sp.appendChild(pm);
      pm.appendChild(powerWrap);
    }

    var txWrap=transactions.closest('.mobile-wrap')||transactions;
    var around=dashboard.querySelector('.blx-grid.blx-three > .blx-card:nth-child(1)');
    var injury=dashboard.querySelector('.blx-grid.blx-three > .blx-card:nth-child(2)');
    var hall=dashboard.querySelector('.blx-hof-feature');
    if(txWrap&&around&&injury&&hall){
      var nr=document.createElement('div');
      nr.className='blsn-news-row';
      hall.parentNode.insertBefore(nr,hall);
      nr.appendChild(txWrap);
      nr.appendChild(around);
      /* 2026-09-28: the injury report shares one box with the Power 5, under it, in the
         standings row's right column; the news row is transactions + around the league.
         2026-10-16: that card is now Top Free Agents (variable name kept) */
      var sideStack=document.querySelector('.blsn-power-main');
      if(sideStack){ sideStack.classList.add('blsn-side-stack'); sideStack.appendChild(injury); }
      else nr.appendChild(injury);
      var oldGrid=dashboard.querySelector('.blx-grid.blx-three');
      if(oldGrid) oldGrid.remove();
    }

    return true;
  }

  function decorateMatchups(){
    var span=document.querySelector('#next_weeks_fantasy_schedule caption span');
    if(span && span.getAttribute('data-blsn-caption')!=='1'){
      var wk=tableWeek();
      span.setAttribute('data-blsn-caption','1');
      span.textContent='';
      span.style.setProperty('display','flex','important');
      span.style.setProperty('align-items','center','important');
      span.style.setProperty('justify-content','space-between','important');
      span.style.setProperty('gap','12px','important');
      var left=document.createElement('strong');
      left.textContent=wk?'WEEK '+wk+' MATCHUPS':'MATCHUPS';
      left.style.cssText='font-size:22px;color:#fff;letter-spacing:.02em;';
      var right=document.createElement('strong');
      right.textContent='';
      right.style.cssText='font-size:13px;color:#eef8ff;letter-spacing:.04em;white-space:nowrap;';
      span.appendChild(left);
      span.appendChild(right);
      weekRange(wk,function(txt){ if(!txt) return; right.setAttribute('data-bl-orig',txt); if(!right.querySelector('.bl-mu-stamp')) right.textContent=txt; });
    }
  }

  function swapStandings(){
    var rows=Array.from(document.querySelectorAll('#standings tbody > tr'));
    if(rows.length<14) return;
    rows.forEach(function(row,i){
      var left=i>=7;
      var pos=(i%7)+1;
      row.style.setProperty('grid-column',left?'1':'2','important');
      row.style.setProperty('grid-row',String(pos),'important');
    });
  }

  /* ---- every transaction type in RECENT TRANSACTIONS (2026-09-23) ----
     MFL's home module only carries waiver pickups (8 rows, no IR or taxi moves). Its footer
     link, the transactions report (O=03, default view), lists every real move — IR, taxi,
     waivers, trades — newest first, with no system rows. Its rows replace the module's,
     markup unchanged; relative player links are made absolute so they survive the move. */
  function loadAllTransactions(){
    var table=document.querySelector('#transactions');
    if(!table||table.getAttribute('data-bl-all')) return;
    table.setAttribute('data-bl-all','loading');
    var url=BASE+'/options?L='+LEAGUE+'&O=03';
    fetch(url,{credentials:'include'}).then(function(r){return r.text();}).then(function(h){
      var src=new DOMParser().parseFromString(h,'text/html').querySelector('table.report');
      var rows=src?Array.from(src.rows).filter(function(tr){return tr.querySelector('td.timestamp');}):[];
      if(!rows.length){table.removeAttribute('data-bl-all');return;}
      var body=table.tBodies[0], footer=body.querySelector('tr.reportfooter');
      Array.from(body.rows).forEach(function(tr){ if(tr.querySelector('td.timestamp')) tr.remove(); });
      rows.forEach(function(tr){
        Array.from(tr.querySelectorAll('a[href]')).forEach(function(a){a.setAttribute('href',new URL(a.getAttribute('href'),url).href);});
        body.insertBefore(document.importNode(tr,true),footer);
      });
      table.setAttribute('data-bl-all',String(rows.length));
      refreshLatest();
    }).catch(function(){table.removeAttribute('data-bl-all');});
  }

  function refreshLatest(){
    var main=document.querySelector('[data-blx-latest-main]');
    var sub=document.querySelector('[data-blx-latest-sub]');
    if(!main||!sub) return;
    var tx=getLatestTransaction();
    if(!tx) return;
    main.textContent=(tx.team?tx.team+' — ':'')+tx.text;
    sub.textContent=tx.date||'Latest MFL transaction';
  }

  /* report pages: tag the column the report is named for so report.css can light it up */
  function decorateReportTables(){
    if(!/^body_options_/.test(document.body.id)) return;
    var HOTS=[/^power rank$/i,/^points$/i,/^pts$/i,/^pf$/i,/^total$/i]; /* priority order, not column order */
    Array.from(document.querySelectorAll('table.report')).forEach(function(tbl){
      if(tbl.getAttribute('data-bl-hot')) return;
      var row=null, idx=-1, hrows=Array.from(tbl.querySelectorAll('tr')).filter(function(tr){return tr.querySelector('th');});
      HOTS.forEach(function(re){ if(row) return; hrows.forEach(function(tr){ if(row) return; Array.from(tr.children).forEach(function(th,i){ if(!row&&re.test(clean(th.textContent))){idx=i;row=tr;} }); }); });
      if(!row||idx<0) return;
      tbl.setAttribute('data-bl-hot','1'); row.children[idx].classList.add('bl-col-hot');
      Array.from(tbl.querySelectorAll('tr')).forEach(function(tr){ var c=tr.children[idx]; if(c&&c.tagName==='TD') c.classList.add('bl-col-hot'); });
    });
  }
  function boot(){
    loadStyles();
    upgradeNav();
    buildTeamPage();
    decorateReportTables();
    [400,1200,3000].forEach(function(ms){setTimeout(buildTeamPage,ms);});
    var tries=0;
    (function wait(){
      tries++;
      var built=buildLowerDashboard();
      if(built && applySportsNetworkLayout()){
        upgradeNav();
        decorateMatchups();
        swapStandings();
        loadAllTransactions();
        [250,900,1800,3500].forEach(function(ms){setTimeout(refreshLatest,ms);});
        upgradeRingRace();
        [500,1500].forEach(function(ms){setTimeout(function(){decorateMatchups();swapStandings();upgradeNav();},ms);});
        return;
      }
      if(tries<40) setTimeout(wait,200);
    })();
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot);
  else boot();
})();