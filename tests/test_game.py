"""Pruebas de Minibólidos en el navegador, sobre el juego ya montado (www/).
Uso: npm run build && python3 tests/test_game.py   (CHROME=/ruta usa un Chrome ya instalado)"""
import functools
import http.server
import os
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

WWW = pathlib.Path(__file__).parent.parent / 'www'
# Las pruebas ven como globales lo que exportan los módulos y el estado de la partida
EXPOSE = """async files=>{for(const f of files){const m=await import('./'+f);for(const k of Object.keys(m))Object.defineProperty(window,k,{get:()=>m[k],configurable:true});
  if(m.game)for(const k of Object.keys(m.game))Object.defineProperty(window,k,{get:()=>m.game[k],set:v=>{m.game[k]=v},configurable:true})}}"""
SHOTS = os.environ.get('SHOTS')
failed = []


def check(name, ok, extra=''):
    print('PASS' if ok else 'FAIL', name, extra)
    if not ok:
        failed.append(name)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=WWW))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{server.server_port}/'


def expose(page):
    page.wait_for_function('!!window.goBack')
    page.evaluate(EXPOSE, sorted(f.name for f in WWW.glob('*.js')))


def shot(page, name):
    if SHOTS:
        page.screenshot(path=os.path.join(SHOTS, name + '.png'))


# el mismo azar en todas las ejecuciones
SEED = "(()=>{let s=1;window.seed=v=>{s=v};Math.random=()=>(s=s*16807%2147483647)/2147483647})()"
ALONE = """()=>{mode=0;goHome();loadTrack(0);state='race';count=0;paused=true;track.me.human=true;track.cars=[track.me];$('menu').hidden=true;$('pads').hidden=$('hud').hidden=false;}"""
AIM = """([v,a])=>{const m=track.me,p=track.pts[10];Object.assign(m,{idx:10,prog:10,ang:p.ang+a,x:p.x+p.nx*88*Math.sign(a),y:p.y+p.ny*88*Math.sign(a),spin:0,boost:0,safe:0});m.vx=v*Math.cos(m.ang);m.vy=v*Math.sin(m.ang);cam.x=m.x;cam.y=m.y;}"""
RUN = "s=>{for(let i=0;i<Math.round(s*120);i++)tick(STEP)}"
AUTOPILOT = "()=>{seed(7);paused=false;const own=control;control=()=>aiControl(track.me);count=0;for(let i=0;i<120*200&&state==='race';i++)tick(STEP);control=own}"
FITS = "[...document.querySelectorAll('#panel button,#table li')].filter(e=>e.offsetParent&&!e.closest('#tracks')).every(e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1)"
PADS_FIT = "(()=>{const b=['steer','brake','gas'].map(i=>$(i).getBoundingClientRect());return b[0].left>=0&&b[0].width>=100&&b[0].right<b[1].left&&b[1].right<b[2].left&&b[2].right<=innerWidth&&b.every(x=>x.bottom<=innerHeight)})()"
RIVALS = """()=>LEVELS.map((_,l)=>{seed(5);level=l;let sum=0,n=0,crashes=0,out=0;for(let rep=0;rep<1;rep++)for(let t=0;t<TRACKS.length;t++){loadTrack(t);track.cars=track.cars.filter(c=>c!==track.me);state='race';const was=new Set();for(let i=0;i<120*200&&track.cars.some(c=>!c.done);i++){tick(STEP);for(const c of track.cars){if(c.wreck&&!was.has(c)){crashes++;was.add(c)}if(!c.wreck)was.delete(c)}}for(const c of track.cars){if(c.done){sum+=c.done;n++}else out++}}return {t:+(sum/n).toFixed(1),crashes,out}})"""


def begin(page):
    page.tap('#go')  # el modo
    page.tap('#go')  # el coche


def test_touch(context, page):
    begin(page)
    page.evaluate('count=0')
    cdp = context.new_cdp_session(page)
    gas, steer = page.locator('#gas').bounding_box(), page.locator('#steer').bounding_box()
    g = {'x': gas['x'] + 50, 'y': gas['y'] + 50, 'id': 1}
    left = {'x': steer['x'] + 20, 'y': steer['y'] + 10, 'id': 2}
    right = {**left, 'x': steer['x'] + steer['width'] - 20, 'y': steer['y'] + steer['height'] - 10}
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [g]})
    page.wait_for_timeout(700)
    before = page.evaluate('track.me.ang')
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [g, left]})
    page.wait_for_timeout(250)
    check('gas y giro a la vez con dos dedos', page.evaluate('input.gas&&input.x===-1') and page.evaluate('track.me.ang') < before)
    shot(page, 'carrera')
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [g, right]})
    page.wait_for_timeout(100)
    check('deslizar el pulgar cambia de lado', page.evaluate('input.gas&&input.x===1'))
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    page.wait_for_timeout(100)
    check('al soltar se paran los controles', page.evaluate('!input.gas&&input.x===0'))
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [left]})
    check('las flechas solo giran', page.evaluate('humanControl().steer===-1&&!humanControl().gas&&!humanControl().brake'))
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})


def test_keyboard(page):
    page.keyboard.down('ArrowUp')
    check('teclado: arriba es gas', page.evaluate('humanControl().gas'))
    page.keyboard.up('ArrowUp')
    page.keyboard.down('ArrowDown')
    check('teclado: abajo es freno', page.evaluate('humanControl().brake&&!humanControl().gas'))
    page.keyboard.up('ArrowDown')
    check('teclado: al soltar se para', page.evaluate('!humanControl().gas&&!humanControl().brake'))


def test_pads_fit(page):
    for width, height in ((320, 640), (360, 740), (740, 360)):
        page.set_viewport_size({'width': width, 'height': height})
        check(f'controles separados y dentro en {width}x{height}', page.evaluate(PADS_FIT))
        if width == 740:
            shot(page, 'apaisado')
    page.set_viewport_size({'width': 390, 'height': 760})


def test_crash(page):
    page.evaluate(ALONE)
    page.evaluate(AIM, [320, 1.2])
    page.evaluate(RUN, .15)
    check('choque fuerte destruye el coche', page.evaluate('!!track.me.wreck'))
    page.evaluate('input.gas=true')
    page.evaluate(RUN, 1.1)
    check('sin control mientras espera', page.evaluate('Math.hypot(track.me.vx,track.me.vy)===0'))
    page.wait_for_timeout(200)
    shot(page, 'helicoptero')
    page.evaluate(RUN, 1.55)
    check('tras la entrega corre, en pista', page.evaluate('Math.hypot(track.me.vx,track.me.vy)>50&&track.me.dist<62'))
    page.evaluate('input.gas=false')
    page.evaluate(RUN, 1.2)
    check('el helicóptero desaparece', page.evaluate('track.me.wreck===null'))
    page.evaluate(AIM, [320, .2])
    page.evaluate(RUN, .3)
    check('un roce solo rebota', page.evaluate('!track.me.wreck'))
    page.evaluate('goHome()')


# con 380 llega acelerando; con 200, sin gas
JUMP = """v=>{loadTrack(TRACKS.findIndex(t=>t.items.some(i=>i[0]==='jump')));state='race';count=0;paused=true;track.me.human=true;track.cars=[track.me];$('menu').hidden=true;$('hud').hidden=false;const m=track.me,j=track.jumps[0],n=track.pts.length;const i=mod(j.idx-4,n),p=track.pts[i];Object.assign(m,{idx:i,prog:i,x:p.x,y:p.y,ang:j.ang,air:0,safe:9,boost:0});m.vx=v*Math.cos(j.ang);m.vy=v*Math.sin(j.ang);cam.x=m.x;cam.y=m.y;input.gas=v>300;}"""


def test_jumps(page):
    page.evaluate(JUMP, 380)
    page.evaluate('for(let i=0;i<200&&track.me.air<=0;i++)tick(STEP)')
    check('la rampa hace volar', page.evaluate('track.me.air>0'))
    page.evaluate(RUN, .2)
    page.wait_for_timeout(150)
    shot(page, 'salto')
    page.evaluate(RUN, .4)
    check('con impulso cae al otro lado', page.evaluate('!track.me.wreck&&track.me.air<=0'))
    page.evaluate(JUMP, 200)
    page.evaluate('for(let i=0;i<400&&!track.me.wreck;i++)tick(STEP)')
    check('sin impulso cae al foso y estalla', page.evaluate('!!track.me.wreck&&track.me.wreck.fall'))
    page.evaluate(RUN, .55)
    page.wait_for_timeout(150)
    shot(page, 'foso')
    page.evaluate(RUN, 2)
    ahead = page.evaluate("(()=>{const j=track.jumps[0],m=track.me;return (m.x-j.x)*Math.cos(j.ang)+(m.y-j.y)*Math.sin(j.ang)-JUMP.gap})()")
    check('el helicóptero lo deja pasado el foso', ahead > 0 and page.evaluate('track.me.wreck===null||track.me.wreck.t>=CRASH.drop'), round(ahead))


CONE = """()=>{loadTrack(0);state='race';count=0;paused=true;track.me.human=true;track.cars=[track.me];const m=track.me,p=track.pts[track.cones[0].idx-12];track.items=[{type:'cone',x:p.x+40*Math.cos(p.ang),y:p.y+40*Math.sin(p.ang),wait:0}];Object.assign(m,{idx:track.cones[0].idx-12,x:p.x,y:p.y,ang:p.ang,safe:0});m.vx=350*Math.cos(p.ang);m.vy=350*Math.sin(p.ang);input.gas=true;cam.x=m.x;cam.y=m.y;}"""


def test_cones(page):
    page.evaluate(CONE)
    page.evaluate(RUN, .2)
    check('el cono se queda debajo', page.evaluate('track.me.cone>0&&track.items[0].wait>0'))
    page.evaluate(RUN, 1)
    slow = page.evaluate('Math.hypot(track.me.vx,track.me.vy)')
    check('con el cono va lento', slow < 200, round(slow))
    steps = page.evaluate('(()=>{let i=0;while(track.me.cone>0&&i<2400){tick(STEP);i++}return i})()')
    check('se suelta tras recorrer un tramo', 0 < steps < 240 and page.evaluate('track.loose.length===1'), f'{1.2 + steps / 120:.1f} s en total')
    page.evaluate('input.gas=false;paused=false')
    page.evaluate('goHome()')


REVERSE = """()=>{mode=0;goHome();startRace();count=0;paused=true;track.cars=[track.me];track.items=[];const m=track.me,n=track.pts.length,p=track.pts[n-6];
  Object.assign(m,{idx:n-6,prog:n-6,x:p.x,y:p.y,ang:p.ang});clock=25;
  const run=(gas,brake,s)=>{input.gas=gas;input.brake=brake;for(let i=0;i<s*120;i++)tick(STEP)};
  run(true,false,1.3);const first=bestLap;run(false,true,4.5);const back=m.prog<n;run(true,false,2.5);clearInput();return {first,back,best:bestLap}}"""


def test_records(page):
    lap = page.evaluate(REVERSE)
    check('volver a cruzar la meta marcha atrás no cuenta como vuelta', lap['back'] and lap['best'] == lap['first'], lap)
    page.evaluate("Object.keys(localStorage).forEach(k=>localStorage.removeItem(k))")
    page.evaluate("seed(9);mode=1;cup=newCup();cup.up=UPGRADES.map(()=>4);startRace()")
    ident = page.evaluate('trackId')
    finish_race(page)
    page.evaluate(f"cup=null;mode=0;store.set('track',{ident});goHome();startRace()")
    finish_race(page)
    check('el récord del coche mejorado no pisa el de carrera suelta', 'Es tu nuevo récord' in page.inner_text('#info'), page.inner_text('#info'))
    page.evaluate("Object.keys(localStorage).forEach(k=>localStorage.removeItem(k));mode=0;goHome()")


CAMERA = """fps=>{goHome();track.me.vx=track.me.vy=0;cam.x=track.me.x-400;cam.y=track.me.y;for(let i=0;i<fps/4;i++)follow(1/fps);return track.me.x-cam.x}"""
KEYS_BEHIND = """()=>{seed(3);cup=newCup();let bad=0;for(let r=0;r<20;r++)for(let i=0;i<TRACKS.length;i++){loadTrack(i);for(const k of track.items.filter(x=>x.type==='wrench'))
  if(track.cones.some(c=>[...Array(CONE.steps).keys()].some(q=>{const p=track.pts[mod(c.idx+q,track.pts.length)];return Math.hypot(k.x-p.x,k.y-p.y)<44})))bad++}goHome();return bad}"""


def test_details(page):
    slow, fast = page.evaluate(CAMERA, 60), page.evaluate(CAMERA, 120)
    check('la cámara va igual a 60 y a 120 Hz', abs(slow - fast) < 5, [round(slow), round(fast)])
    check('la letra pinta bien el signo º', page.evaluate("(()=>{const c=document.createElement('canvas').getContext('2d');c.font='100px '+getComputedStyle(document.body).fontFamily;return c.measureText('º').actualBoundingBoxDescent<-15})()"))
    check('ninguna llave entre los conos', page.evaluate(KEYS_BEHIND) == 0)
    begin(page)
    page.evaluate('audio.suspend()')
    page.wait_for_timeout(200)
    page.tap('#pause')
    page.tap('#go')
    page.wait_for_timeout(300)
    check('el sonido vuelve tras una interrupción', page.evaluate("audio.state==='running'"))
    check('atrás en carrera: pausa', page.evaluate("goBack()&&paused"))
    check('atrás en la pausa: vuelve al menú', page.evaluate("goBack()&&state==='menu'&&!paused"))
    check('atrás en el menú: deja salir', page.evaluate('goBack()===false'))


HUD_KEYS = "$('keys').textContent"
ALL_DONE = "count=0;clock=60;track.cars.forEach(c=>{c.done=c.who?70:60})"


def test_hud(page):
    check('los tiempos nunca llegan a 60 segundos', page.evaluate('[59.97,119.96,59.94,75.25].map(fmt)') == ['1:00.0', '2:00.0', '0:59.9', '1:15.3'], page.evaluate('[59.97,119.96,59.94,75.25].map(fmt)'))
    page.evaluate(f"store.set('cup','');mode=1;goHome();$('go').click();$('go').click();{ALL_DONE};track.me.keys=4")
    page.wait_for_timeout(100)
    before = page.evaluate(HUD_KEYS)
    page.evaluate('finish()')
    page.wait_for_timeout(300)
    check('al cruzar la meta las llaves se cuentan una vez', [before, page.evaluate(HUD_KEYS)] == ['Llaves 4', 'Llaves 7'], page.evaluate(HUD_KEYS))
    page.wait_for_timeout(2000)
    for who, pos in (('1', 'ganar'), ('0', 'perder')):
        page.evaluate(f"store.set('run','');mode=2;goHome();$('go').click();$('go').click();run.round=18;run.order=TRACKS.map((_,i)=>i);startRace();{ALL_DONE}")
        page.evaluate(f"if(!{who})track.me.done=80;finish()")
        page.wait_for_timeout(300)
        check(f'al {pos} el último circuito sigue siendo el 19 de 19', page.evaluate(HUD_KEYS).split('\n')[0] == 'Circuito 19/19', page.evaluate(HUD_KEYS))
        page.wait_for_timeout(2000)
    page.evaluate("store.set('run','');store.set('cup','');store.set('bestrun',0);mode=0;goHome();startRace();count=0")
    page.tap('#pause')
    page.keyboard.down('ArrowUp')
    check('las reglas suenan por el aviso que les da main', page.evaluate('game.onBeep===beep'))
    check('en pausa las teclas no aceleran', page.evaluate('!input.gas'))
    page.keyboard.up('ArrowUp')
    page.evaluate('goHome()')


def test_restart(page):
    page.evaluate("mode=1;cup=newCup();cup.race=6;saveCup();goHome()")
    page.tap('#restart button')
    check('un toque en «Empezar uno nuevo» pregunta y no borra', page.evaluate("loadCup()?.race===6") and page.inner_text('#restart button') == '¿Seguro? Toca otra vez', page.inner_text('#restart button'))
    check('  textos dentro de sus cajas', page.evaluate(FITS))
    page.wait_for_timeout(3300)
    check('a los 3 segundos se olvida', page.inner_text('#restart button') == 'Empezar uno nuevo')
    page.tap('#restart button')
    page.evaluate('goHome()')
    page.tap('#restart button')
    check('al salir y volver hay que confirmar de nuevo', page.evaluate("loadCup()?.race===6"))
    page.tap('#restart button')
    check('el segundo toque lo borra', page.evaluate("loadCup()===null&&$('go').textContent==='Empezar campeonato'"))
    page.evaluate('mode=0;goHome()')


def test_csp(page):
    page.evaluate("const s=document.createElement('script');s.textContent='window.hacked=1';document.body.append(s);document.body.insertAdjacentHTML('beforeend','<img src=x onerror=\"window.hacked=2\">')")
    page.wait_for_timeout(200)
    check('la página solo ejecuta su propio código', page.evaluate('window.hacked===undefined'), page.evaluate('window.hacked'))


def test_tracks(page):
    bad = page.evaluate("""TRACKS.flatMap((t,i)=>{loadTrack(i);const n=track.pts.length,out=[];
      for(const j of track.jumps){let turn=0;for(let k=-14;k<14;k++)turn=Math.max(turn,Math.abs(angDiff(track.pts[mod(j.idx+k,n)].ang,j.ang)));if(turn>.4)out.push(t.name+': salto en curva');
        for(const c of track.cones)if(mod(j.idx-c.idx,n)<CONE.steps+14)out.push(t.name+': conos pegados al salto')}
      if(track.pts.some(p=>p.x<110||p.x>W-110||p.y<110||p.y>H-110))out.push(t.name+': se sale del mapa');return out})""")
    check('19 circuitos: saltos en recta y lejos de los conos', page.evaluate('TRACKS.length===19') and not bad, bad)
    check('nombres distintos', page.evaluate('new Set(TRACKS.map(t=>t.name)).size===19'))


END_AT = """pos=>{seed(2);loadTrack(0);startRace();count=0;clock=60;bestLap=20;const o=[3,2,1].slice(0,pos-1).concat(0,[3,2,1].slice(pos-1));track.cars.forEach(c=>{c.done=50+o.indexOf(c.who)});finish()}"""


# con el sello ya puesto: ningún borde de la zona libre se queda sin pintar, ni en pleno temblor
PAINTED = """()=>{const c=document.createElement('canvas');c.width=390;c.height=420;const g=c.getContext('2d');
  return ['podium','last','alone','garage'].every((k,i)=>[.5,1,1.56,1.6,1.7,4].every(t=>[[390,420],[360,360],[390,200],[200,420]].every(([w,h])=>{g.clearRect(0,0,390,420);
    drawPodium(g,{w,h,notch:0},{garage:i===3,pos:[1,4,2][i],lost:i%3>0,stamped:i%3>0,car:i,order:[0,1,2,3],t});const d=g.getImageData(0,0,w,h).data;
    for(let q=0;q<w*h;q++){const x=q%w,y=q/w|0;if((x<2||y<2||x>w-3||y>h-3)&&d[q*4+3]<255)return false}return true})))}"""


# ¿Lleva sello la escena del final? Se compara lo pintado con la misma escena con sello a propósito
STAMPED = """()=>{const paint=s=>{const c=document.createElement('canvas');c.width=390;c.height=420;const g=c.getContext('2d');drawPodium(g,{w:390,h:420,notch:0},{...s,t:4});return c.toDataURL()};
  return paint(scene)===paint({...scene,stamped:true})&&paint(scene)!==paint({...scene,stamped:false})}"""


def test_stamp(page):
    """El sello de FAILED es solo para el eliminado: en los demás modos, el último llora sin él"""
    for mode, name in enumerate(('carrera suelta', 'campeonato', 'eliminación')):
        page.evaluate("m=>{mode=m;goHome();if(m===1)game.cup=newCup();if(m===2)game.run=newRun();startRace();count=0;clock=60;track.cars.forEach(c=>{c.done=c.who?60+c.who:70});finish()}", mode)
        page.wait_for_timeout(2300)
        seen = [page.evaluate('sceneFor(scene)'), page.evaluate(STAMPED)]
        check(f'último en {name}: {"con" if mode == 2 else "sin"} sello', seen == ['last', mode == 2], seen)
    page.evaluate("store.set('cup','');store.set('run','');mode=0;goHome()")


def test_podium(page):
    page.evaluate('mode=0;goHome()')
    for pos, title in ((1, '¡Ganaste!'), (3, 'Has quedado 3º'), (4, 'Has quedado 4º')):
        page.evaluate(END_AT, pos)
        page.wait_for_timeout(2300)
        check(f'puesto {pos}: escena y titular', page.evaluate('scene.pos') == pos and page.inner_text('#title') == title, page.evaluate('scene.order'))
        check('  textos dentro de sus cajas', page.evaluate(FITS))
        page.wait_for_timeout(3000 if pos == 4 else 0)
        shot(page, f'podio{pos}')
        check('  la escena que toca', page.evaluate('sceneFor(scene)') == ('podium' if pos <= 3 else 'last'))
    check('la escena se pinta de lado a lado', page.evaluate(PAINTED))
    page.set_viewport_size({'width': 780, 'height': 360})
    page.wait_for_timeout(200)
    check('podio apaisado: queda sitio a la izquierda del panel', page.evaluate("$('panel').getBoundingClientRect().left>300&&$('quit').getBoundingClientRect().bottom<=innerHeight"))
    shot(page, 'podio_apaisado')
    page.set_viewport_size({'width': 390, 'height': 760})
    page.tap('#go')
    check('al volver a correr se quita el podio', page.evaluate("scene===null&&!$('menu').classList.contains('scene')"))
    page.evaluate('goHome()')


def test_elimination(page):
    page.evaluate("store.set('run','');mode=0;goHome()")
    page.tap('#modes button:nth-child(3)')
    begin(page)
    check('eliminación: empieza sin ningún obstáculo', page.evaluate("run.round===0&&state==='race'&&track.items.every(i=>i.type==='star')&&track.cones.length===0"))
    page.evaluate("count=0;clock=60;tally={lead:2,clean:1,outs:0,lifts:0,dirty:false,out:false};track.cars.forEach(c=>{c.done=c.who?70:60});finish()")
    page.wait_for_timeout(2300)
    check('primero: pasa y se guarda', page.inner_text('#title') == '¡Pasas!' and page.evaluate('loadRun().round===1'))
    check('  puntos: el desglose y el total', page.locator('#points li').count() == 4 and page.evaluate('run.points>0&&loadRun().points===run.points'), page.inner_text('#points'))
    check('  textos dentro de sus cajas', page.evaluate(FITS))
    shot(page, 'puntos')
    page.tap('#go')
    check('  segundo circuito: un obstáculo', page.evaluate("track.items.filter(i=>i.type!=='star').length===1"))
    page.evaluate("count=0;clock=60;track.cars.forEach(c=>{c.done=c.who===2?50:60+c.who});finish()")
    page.wait_for_timeout(2300)
    check('segundo: eliminado y borrado', page.inner_text('#title') == 'Eliminado' and page.evaluate('loadRun()===null&&bestRun()===1'), page.inner_text('#info'))
    check('  eliminado siendo segundo: llora solo, no en el podio', page.evaluate("scene.lost&&sceneFor(scene)==='alone'"))
    page.wait_for_timeout(3000)
    shot(page, 'eliminado')
    page.tap('#go')
    check('empezar de nuevo vuelve al primer circuito', page.evaluate("run.round===0&&state==='race'"))
    page.evaluate("run.round=3;saveRun(run);count=0")
    page.tap('#pause')
    page.tap('#quit')
    check('salir en plena carrera es quedar eliminado', page.evaluate("loadRun()===null&&run===null"))
    page.evaluate('mode=0;goHome()')


COVERED = """i=>{mode=0;goHome();loadTrack(15);state='race';count=0;paused=true;$('menu').hidden=true;track.cars=[track.me];const c=track.covers[i],k=mod(c.hide+Math.round(c.hideLen/2),track.pts.length),p=track.pts[k];Object.assign(track.me,{idx:k,x:p.x,y:p.y,ang:p.ang});for(let q=0;q<200;q++)fadeCovers(-0);c.time=0;c.alpha=1}"""
DARK = """()=>{const v=$('view'),c=document.createElement('canvas');c.width=v.width;c.height=v.height;const g=c.getContext('2d');g.drawImage(v,0,0);const at=(x,y)=>{const d=g.getImageData(x*2-6,y*2-6,12,12).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]+d[i+1]+d[i+2];return s/(d.length/4)};
  const a=track.me.ang,cx=innerWidth/2,cy=innerHeight*.42;return {ahead:at(cx+60*Math.cos(a),cy+60*Math.sin(a)),behind:at(cx-90*Math.cos(a),cy-90*Math.sin(a))}}"""


NIGHT = """name=>{goHome();loadTrack(TRACKS.findIndex(t=>t.name===name));state='race';count=0;paused=true;$('menu').hidden=true;track.cars=[track.me];track.items=[];lookAtMe()}"""
LAMP = """()=>{const v=$('view'),c=document.createElement('canvas');c.width=v.width;c.height=v.height;const g=c.getContext('2d');g.drawImage(v,0,0);const n=track.pts.length,z=Math.max(.62,Math.min(1.6,innerWidth/1000));
  const at=i=>{const p=track.pts[mod(i,n)],s=(Math.round(mod(i,n)/11)%2?1:-1)*20,x=innerWidth/2+(p.x+p.nx*s-cam.x)*z,y=innerHeight*.42+(p.y+p.ny*s-cam.y)*z,d=g.getImageData(x*2-5,y*2-5,10,10).data;let t=0;for(let q=0;q<d.length;q+=4)t+=d[q]+d[q+1]+d[q+2];return t/(d.length/4)};
  return {lamp:at(44),between:at(49.5|0)}}"""


def night_light(page, name):
    page.evaluate(NIGHT, name)
    page.wait_for_timeout(300)
    light = page.evaluate(DARK)
    if name == 'Las Farolas':
        page.evaluate("(()=>{const p=track.pts[47];cam.x=p.x;cam.y=p.y;track.me.x=p.x;track.me.y=p.y+400;track.me.wreck={t:0,x:-999,y:-999};})()")
        page.evaluate("(()=>{const p=track.pts[47];track.me.x=p.x;track.me.y=p.y})()")
        page.wait_for_timeout(900)
        light.update(page.evaluate(LAMP))
    return light


LOUD = """async id=>{const {makeBand}=await import('./band.js'),bars=id==='menu'?[0]:[0,12,20];let top=0;for(const bar of bars){const c=new OfflineAudioContext(1,44100*8,44100),b=makeBand(c,c.destination);for(let s=0;s<64;s++)for(const e of notesAt(s+bar*16,id))b[e.on](e,.05+s*STEP_TIME);const d=(await c.startRendering()).getChannelData(0);top=Math.max(top,d.reduce((m,v)=>Math.max(m,Math.abs(v)),0))}return top}"""


def test_music(page):
    page.evaluate('mode=0;goHome()')
    # se oyen como mucho a la mitad (VOLUME en music): 1,8 deja margen al ruido al azar de la percusión
    peaks = {str(k): round(page.evaluate(LOUD, k), 2) for k in ['menu', *range(19)]}
    levels = {k: page.evaluate(LOUDNESS, k) for k in (0, 3, 9, 12, 15, 16)}
    check('  las cumbias, tan fuertes como los demás', max(levels.values()) - min(levels.values()) < 3, levels)
    check('música: los 20 temas suenan y no saturan', all(.1 < p < 1.8 for p in peaks.values()), peaks)
    begin(page)
    page.wait_for_timeout(500)
    before = page.evaluate('heard.notes')
    page.wait_for_timeout(500)
    check('la música avanza durante la carrera', page.evaluate('heard.notes') > before > 0)
    page.wait_for_timeout(1700)
    check('  y es la del circuito', page.evaluate('heard.song===trackId'), page.evaluate('heard.song'))
    page.tap('#pause')
    check('  textos dentro de sus cajas', page.evaluate(FITS))
    page.tap('#music')
    page.wait_for_timeout(100)
    before = page.evaluate('heard.notes')
    page.wait_for_timeout(500)
    check('Música: no la para y se recuerda', page.evaluate('heard.notes') == before and page.evaluate("store.get('music')==='no'&&soundOn"))
    page.tap('#music')
    page.evaluate('goHome()')
    page.wait_for_timeout(2100)
    check('en el menú vuelve la del menú', page.evaluate("heard.song==='menu'"))


RENDER = """async kind=>{const {makeEffects}=await import('./effects.js'),c=new OfflineAudioContext(2,44100*3,44100),e=makeEffects(c,c.destination);
  if(kind==='motor')e.motor({speed:300,gas:true,on:true});else if(kind==='heli')e.heli(1.6);else if(kind!=='nada')e.play[kind](.05);
  const d=(await c.startRendering()).getChannelData(0);return +d.reduce((m,v)=>Math.max(m,Math.abs(v)),0).toFixed(2)}"""


LIGHTS = """n=>{startRace();paused=true;count=n;clock=n>0?0:-n;render(0);const v=$('view'),c=document.createElement('canvas');c.width=v.width;c.height=v.height;const g=c.getContext('2d');g.drawImage(v,0,0);
  return [-62,0,62].map(x=>{const [r,q,b]=g.getImageData((innerWidth/2+x*.95)*2,212*2+8,1,1).data;return r>180&&q<90?'R':q>180&&r<120?'V':r<90&&q<90?'-':'?'}).join('')}"""


def test_signals(page):
    page.evaluate("mode=0;goHome();loadTrack(0)")
    seen = [page.evaluate(LIGHTS, n) for n in (3.05, 2.5, 1.5, .5, -.3)]
    check('semáforo: una roja por segundo y las tres verdes en la salida', seen == ['---', 'R--', 'RR-', 'RRR', 'VVV'], seen)
    shot(page, 'semaforo')
    check('  recogido al poco de salir', page.evaluate(LIGHTS, -1.5).count('V') == 0)
    page.evaluate("startRace();count=0;clock=60;track.cars.forEach(c=>{c.done=c.who?70:60});finish()")
    page.wait_for_timeout(900)
    check('meta: bandera y aviso antes del resultado', page.inner_text('#msg') == '¡Meta!' and page.evaluate("$('menu').hidden"))
    shot(page, 'meta')
    page.wait_for_timeout(1300)
    check('  y después, el resultado sin el aviso', not page.evaluate("$('menu').hidden") and page.text_content('#msg') == '')
    page.evaluate('goHome()')


# Cuántos puntos del color de su letrero hay justo encima de tu coche
PRIZE = """([type,who])=>{seed(3);loadTrack(0);startRace();count=0;clock=20;paused=false;const c=track.cars.find(q=>q.who===who);track.me.human=true;lookAtMe();render(0);const z=$('view').width/innerWidth;
  if(type)game.onPick(type,c);render(.35);const g=$('view').getContext('2d'),d=g.getImageData(innerWidth*z*.2,innerHeight*z*.2,innerWidth*z*.6,innerHeight*z*.35).data;let n=0;for(let i=0;i<d.length;i+=4)if(type==='wrench'?d[i]===53&&d[i+1]===197&&d[i+2]===240:d[i]===255&&d[i+1]===201&&d[i+2]===23)n++;paused=true;return n}"""


PADS = """()=>['#steer .l','#steer .r','#gas','#brake'].filter(q=>document.querySelector(q).classList.contains('on')).length"""


# Doce segundos de la pantalla principal: mensajes que salen, lo más que tarda uno en decir lo que pulsa el coche y cambios de pedal
LESSON = """async()=>{const on=q=>$('pads').querySelector(q).classList.contains('on'),said=new Set();let last='',changes=0,wrongSince=0,late=0;
  for(const end=performance.now()+12000;performance.now()<end;await new Promise(requestAnimationFrame)){const text=$('say').textContent,pedal=on('#brake')?'Frena':on('#gas')?'Acelera':'';
    said.add(text);if(pedal!==last){changes++;last=pedal}
    const right=pedal==='Frena'?pedal:on('.l')?'Giro izquierda':on('.r')?'Giro derecha':pedal;
    if(text===right)wrongSince=0;else{wrongSince||=performance.now();late=Math.max(late,performance.now()-wrongSince)}}
  return {said:[...said],late:Math.round(late),changes}}"""


# Salirse en la eliminación: píxeles rojos del letrero debajo del coche, con puntos y sin ellos
LOSS = """()=>{const red=()=>{render(0);const z=$('view').width/innerWidth,d=$('view').getContext('2d').getImageData(innerWidth*z*.2,innerHeight*z*.1,innerWidth*z*.6,innerHeight*z*.6).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]===227&&d[i+1]===38&&d[i+2]===46)n++;return n};
  mode=2;game.run=newRun();startRace();count=0;clock=20;paused=false;lookAtMe();const before=red();game.onPoints('Fuera',-50,false);render(.3);const after=red();paused=true;return after-before}"""


def test_random(page):
    """Carrera suelta al azar: cada vez otro circuito, el marcador dice cuál y los demás modos no cambian"""
    page.evaluate("store.set('track',4);mode=0;goHome()")
    page.tap('#random')
    check('al azar: queda marcado solo el dado', page.evaluate("[...document.querySelectorAll('#tracks [aria-pressed=true]')].map(b=>b.id).join()") == 'random')
    page.tap('#go')
    page.tap('#go')
    page.wait_for_timeout(200)
    check('  el marcador dice qué circuito ha tocado', page.inner_text('#keys') == page.evaluate('TRACKS[trackId].name'), page.inner_text('#keys'))
    drawn = page.evaluate('[...Array(150)].map(()=>{startRace();return trackId})')
    check('  salen todos y nunca dos veces seguidas', len(set(drawn)) == page.evaluate('TRACKS.length') and all(a != b for a, b in zip(drawn, drawn[1:])), drawn[:12])
    check('  se recuerda al volver a abrir', page.evaluate("store.get('random')") == '1')
    page.evaluate("game.cup=newCup();startRace()")
    check('  el campeonato sigue su orden', page.evaluate('trackId===cup.order[0]'))
    page.evaluate("goHome()")
    page.tap('#tracks button[data-i="1"]')
    page.evaluate('startRace()')
    page.wait_for_timeout(200)  # el marcador se pone al día en el siguiente dibujo
    ran = [page.evaluate('trackId'), page.is_visible('#keys')]
    check('  al tocar un circuito se corre ese', ran == [1, False], ran)
    page.evaluate("store.set('track',0);goHome()")


def test_loss(page):
    check('eliminación: lo que se pierde sale en letras rojas', page.evaluate(LOSS) > 100)
    page.evaluate('paused=false;mode=0;game.run=null;goHome()')


def test_demo(page):
    """En la pantalla principal, los mandos pequeños se encienden solos encima del panel"""
    page.evaluate('paused=false;mode=0;goHome()')
    page.wait_for_timeout(600)
    box, panel = page.locator('#pads').bounding_box(), page.locator('#panel').bounding_box()
    check('menú: mandos de muestra encima del panel', box['y'] >= 0 and box['y'] + box['height'] <= panel['y'], [box, panel['y']])
    check('  se encienden solos y no se pueden tocar', page.evaluate(PADS) > 0 and page.evaluate("getComputedStyle($('gas')).pointerEvents==='none'"))
    shot(page, 'mandos')
    left, lesson, right = (page.locator(q).bounding_box() for q in ('#steer', '#lesson', '#pedals'))
    check('  el tutorial va entre las flechas y los pedales, sin pisarlos', left['x'] + left['width'] <= lesson['x'] and lesson['x'] + lesson['width'] <= right['x'], [left, lesson, right])
    seen = page.evaluate(LESSON)
    check('  dice lo que pulsa el coche', seen['late'] < 1000 and {'Acelera', 'Frena'} <= set(seen['said']) and len(seen['said']) >= 3, seen)
    check('  el gas y el freno no parpadean', seen['changes'] <= 16, seen)
    page.tap('#go')
    check('  al elegir coche no estorban', not page.is_visible('#pads'))
    page.tap('#go')
    page.wait_for_timeout(200)
    check('  en la carrera, los de siempre, sueltos y sin tutorial', not page.is_visible('#lesson') and page.evaluate("!$('pads').classList.contains('demo')&&!$('pads').hidden") and page.evaluate(PADS) == 0)
    page.set_viewport_size({'width': 760, 'height': 360})
    page.evaluate('goHome()')
    page.wait_for_timeout(300)
    check('  sin sitio, no salen', not page.is_visible('#pads'))
    page.set_viewport_size({'width': 390, 'height': 760})
    page.wait_for_timeout(500)  # a que el lienzo vuelva a su tamaño


def test_pickups(page):
    none, turbo, key = (page.evaluate(PRIZE, [t, 0]) for t in (None, 'star', 'wrench'))
    shot(page, 'llave')
    check('turbo y llave: letrero sobre tu coche', turbo > none + 300 and key > 300, [none, turbo, key])
    check('  el de un rival no lleva letrero', page.evaluate(PRIZE, ['wrench', 2]) < key / 2)
    check('  se borran al cambiar de carrera', page.evaluate(PRIZE, [None, 0]) == none)
    page.evaluate('goHome()')


def test_effects(page):
    peaks = {k: page.evaluate(RENDER, k) for k in ['motor', 'heli', 'crash', 'fall', 'drop', 'bump', 'skid', 'lastLap', 'lamp', 'go', 'star', 'wrench', 'vent']}
    check('efectos: todos suenan y ninguno satura', all(.05 < p < 1.2 for p in peaks.values()), peaks)
    check('  sin coche ni helicóptero, silencio', page.evaluate(RENDER, 'nada') < .001)
    mix = {k: max(page.evaluate(MIX, [k, i]) for i in (0, 3, 12, 15)) for k in ['bump', 'drop', 'crash', 'fall', 'go', 'lastLap', 'star', 'wrench']}
    check('  un golpe con la música y el motor no cruje', all(p < 1 for p in mix.values()), mix)
    under = {k: page.evaluate(ENGINE, k) for k in (0, 3, 17)}
    check('el motor deja oír la música: al menos 5 dB por debajo', all(v > 5 for v in under.values()), under)
    check('las reglas piden los sonidos por el aviso que les da main', page.evaluate('game.onSound===playSound'))


# Los temas suenan igual de fuerte: nivel de su parte completa, sin los graves que un móvil no da
LOUDNESS = """async id=>{const {makeBand}=await import('./band.js'),from=themeOf(id).cumbia?18:barsOf(id)-20,c=new OfflineAudioContext(1,44100*7,44100),f=c.createBiquadFilter();f.type='highpass';f.frequency.value=350;f.connect(c.destination);const b=makeBand(c,f);
  for(let s=0;s<56;s++)for(const e of notesAt(s+from*16,id))b[e.on](e,.05+s*STEP_TIME);const d=(await c.startRendering()).getChannelData(0);return +(10*Math.log10(d.reduce((m,v)=>m+v*v,0)/d.length)).toFixed(1)}"""
# Cuánto más bajo suena el motor que la música, en decibelios, con los volúmenes del juego y sin los graves que un móvil no da
ENGINE = """async id=>{const {makeBand}=await import('./band.js'),{makeEffects}=await import('./effects.js');const loud=async(v,fill)=>{const c=new OfflineAudioContext(1,44100*6,44100),f=c.createBiquadFilter(),g=c.createGain();f.type='highpass';f.frequency.value=350;g.gain.value=v;g.connect(f).connect(c.destination);fill(c,g);const d=(await c.startRendering()).getChannelData(0).slice(22050);return 10*Math.log10(d.reduce((m,x)=>m+x*x,0)/d.length)};
  const from=themeOf(id).cumbia?18:barsOf(id)-20,music=await loud(.44,(c,g)=>{const b=makeBand(c,g);for(let s=0;s<50;s++)for(const e of notesAt(s+from*16,id))b[e.on](e,.05+s*STEP_TIME)}),motor=await loud(.9,(c,g)=>makeEffects(c,g).motor({speed:380,gas:true,on:true}));return +(music-motor).toFixed(1)}"""
# Lo peor que puede coincidir: música, motor, derrape y un golpe, con los volúmenes del juego
MIX = """async ([kind,id])=>{const {makeEffects}=await import('./effects.js'),{makeBand}=await import('./band.js'),c=new OfflineAudioContext(2,44100*3,44100),at=v=>{const n=c.createGain();n.gain.value=v;n.connect(c.destination);return n};
  const e=makeEffects(c,at(.9)),b=makeBand(c,at(.44));for(let s=0;s<20;s++)for(const n of notesAt(s+18*16,id))b[n.on](n,.05+s*STEP_TIME);
  e.motor({speed:300,gas:true,on:true});e.play.skid(.9);e.play[kind](1);const d=(await c.startRendering()).getChannelData(0);return +d.reduce((m,v)=>Math.max(m,Math.abs(v)),0).toFixed(2)}"""


def test_autoplay(p, url):
    """En la app no hace falta tocar nada (Capacitor lo permite); en el navegador, basta con tocar en cualquier sitio"""
    for args, app in ((['--autoplay-policy=no-user-gesture-required'], True), (['--autoplay-policy=document-user-activation-required'], False)):
        browser = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--no-sandbox', *args])
        page = browser.new_context(viewport={'width': 390, 'height': 760}, has_touch=True, is_mobile=True).new_page()
        page.goto(url, wait_until='domcontentloaded')
        expose(page)
        page.wait_for_timeout(900)
        notes = page.evaluate('heard.notes')
        if app:
            check('en la app la música suena al abrir, sin tocar nada', notes > 0, notes)
        else:
            page.tap('#title')
            page.wait_for_timeout(500)
            check('en el navegador, al primer toque en cualquier sitio', notes == 0 and page.evaluate('heard.notes') > 0, notes)
        browser.close()


def test_covers_and_night(page):
    for i, kind in enumerate(page.evaluate('(()=>{loadTrack(15);return track.covers.map(c=>c.type)})()')):
        page.evaluate(COVERED, i)
        page.wait_for_timeout(600)
        early = page.evaluate(f'track.covers[{i}].alpha')
        page.wait_for_timeout(2000)
        late = page.evaluate(f'track.covers[{i}].alpha')
        check(f'{kind}: tapa el coche y a los segundos se transparenta', early > .95 and late < .4, [round(early, 2), round(late, 2)])
    light, moon, lamps = (night_light(page, name) for name in ('Medianoche', 'Luna Llena', 'Las Farolas'))
    check('de noche solo se ve lo que alumbran los faros', light['ahead'] > 2 * light['behind'], light)
    check('con luna llena se intuye toda la pista, y los faros aún se notan', light['behind'] * 1.4 < moon['behind'] < moon['ahead'], moon)
    check('las farolas alumbran su tramo', lamps['lamp'] > 1.8 * lamps['between'], lamps)
    page.evaluate('paused=false;goHome()')


def finish_race(page):
    page.evaluate(AUTOPILOT)
    page.wait_for_timeout(2100)


CAR_OF = "track.cars.map(c=>[c.who,c.car,c.color]).sort().map(c=>c.slice(1).join())"
MODE_STARTED = ('cup===null&&run===null', 'cup!==null', 'run!==null')


def test_cars(page):
    page.evaluate("store.set('cup','');store.set('run','')")
    for mode, started in enumerate(MODE_STARTED):
        page.evaluate(f'mode={mode};car=0;goHome()')
        page.tap('#go')
        check(f'modo {mode + 1}: primero se elige coche y aún no empieza nada', page.inner_text('#title') == 'Elige tu coche' and page.evaluate("state==='menu'&&cup===null&&run===null&&sceneFor(scene)==='garage'"))
        page.tap(f'#cars button:nth-child({mode + 2})')
        check('  se marca y se recuerda', page.evaluate(f"store.get('car')==='{mode + 1}'&&$('cars').children[{mode + 1}].getAttribute('aria-pressed')==='true'"), page.inner_text('#info'))
        check('  textos dentro de sus cajas', page.evaluate(FITS))
        page.wait_for_timeout(100)
        shot(page, f'coche{mode + 2}')
        page.tap('#go')
        check('  corre con él y los rivales con los otros tres', page.evaluate(started) and page.evaluate(CAR_OF)[0] == page.evaluate(f"'{mode + 1},'+COLORS[{mode + 1}]") and page.evaluate('new Set(track.cars.map(c=>c.car)).size===4'), page.evaluate(CAR_OF))
    page.evaluate('mode=0;goHome()')
    page.tap('#go')
    check('atrás al elegir coche: vuelve al menú', page.evaluate("goBack()&&$('cars').hidden&&scene===null"))
    page.evaluate("car=2;loadTrack(0);startRace();count=0;clock=60;track.cars.forEach(c=>{c.done=60-c.who});finish()")
    page.wait_for_timeout(5000)
    check('en la derrota sale el piloto elegido', page.evaluate('scene.car===2&&scene.order[3]===2'), page.evaluate('scene.order'))
    shot(page, 'derrota_coche3')
    page.set_viewport_size({'width': 780, 'height': 360})
    page.evaluate('goHome()')
    page.tap('#go')
    page.wait_for_timeout(200)
    shot(page, 'coche_apaisado')
    check('elegir coche apaisado: se llega a todo', page.evaluate("(()=>{const m=$('menu');m.scrollTop=9999;return $('quit').getBoundingClientRect().bottom<=innerHeight})()"))
    page.set_viewport_size({'width': 320, 'height': 568})
    page.wait_for_timeout(200)
    shot(page, 'coche_pequeno')
    check('elegir coche en un móvil pequeño: textos dentro de sus cajas', page.evaluate(FITS))
    page.set_viewport_size({'width': 390, 'height': 760})
    page.evaluate("store.set('car',0);car=0;store.set('cup','');store.set('run','');mode=0;goHome()")


def test_cup(page):
    page.evaluate("seed(11);store.set('cup','');goHome()")
    page.tap('#modes button:nth-child(2)')
    page.tap('#levels button:nth-child(1)')
    page.evaluate("seed(11);$('go').click();$('go').click()")
    order = page.evaluate('cup.order')
    check('9 circuitos distintos de los 19', len(set(order)) == 9 and all(0 <= i < 19 for i in order), order)
    check('hay llaves en la pista', page.evaluate("track.items.filter(i=>i.type==='wrench').length===4"))
    page.evaluate("paused=true;count=0;(()=>{const k=track.items.find(i=>i.type==='wrench');track.me.x=k.x;track.me.y=k.y;track.me.idx=k.idx;touchItems(track.me)})()")
    check('coger una llave la suma', page.evaluate('track.me.keys===1&&track.cars.every(c=>c===track.me||c.keys===0)'))
    names = []
    for i in range(9):
        names.append(page.evaluate('TRACKS.findIndex(t=>t.name===track.name)'))
        finish_race(page)
        pts = page.evaluate('cup.points')
        check(f'carrera {i + 1}: puntos repartidos', sum(pts) == 22 * (i + 1), pts)
        check('  textos dentro de sus cajas', page.evaluate(FITS))
        if i in (0, 8):
            shot(page, f'tabla{i + 1}')
        if i < 8:
            page.tap('#go')
            if i == 0:
                test_shop(page)
            page.evaluate(f"seed({100 + i});$('go').click()")
        if i == 1:
            check('se sale según la clasificación', page.evaluate('track.cars.map(c=>c.who).join()===standings().map(e=>e.who).join()'))
    check('corre los 9 en orden', names == order)
    check('campeonato terminado y borrado', page.evaluate("loadCup()===null&&cup.race===9"))


def test_shop(page):
    page.evaluate('cup.keys=9;cup.rivals[0].bought=[0,2,4];cup.rivals[1].bought=[];cup.rivals[1].keys=1;showShop()')
    check('  taller: dice qué ha comprado cada rival', page.evaluate("[...document.querySelectorAll('#shopNews span')].slice(0,2).map(e=>e.textContent).join('/')") == 'Motor, Neumáticos, Chasis/Nada, ahorra 1 llave')
    before = page.evaluate('makeCar(0,0).tune')
    shot(page, 'taller')
    check('  taller: textos dentro de sus cajas', page.evaluate(FITS))
    check('  taller: nada que deshacer al entrar', not page.is_visible('#undo'))
    arrived = page.evaluate('JSON.stringify([cup.keys,cup.up])')
    page.tap('#shop button:nth-child(1)')
    check('  deshacer: dice cuántas llaves vuelven', page.inner_text('#undo') == 'Deshacer mejoras: +3 llaves', page.inner_text('#undo'))
    check('  textos dentro de sus cajas', page.evaluate(FITS))
    page.tap('#undo button')
    check('  deshacer: todo como al entrar y el botón se va', page.evaluate('JSON.stringify([cup.keys,cup.up])') == arrived and not page.is_visible('#undo'), arrived)
    page.tap('#shop button:nth-child(1)')
    after = page.evaluate('makeCar(0,0).tune')
    check('comprar gasta llaves y mejora el coche', page.evaluate('cup.keys===6&&cup.up[0]===1') and after['gas'] / after['drag'] > before['gas'] / before['drag'])
    page.evaluate('upgrade(0);upgrade(0)')
    pips = page.evaluate("(()=>{showShop();return ['base','on',''].map(k=>[...$('shop').querySelector('.pips').children].filter(u=>u.className===k).length)})()")
    check('la barra del taller: puntos del coche, comprados y huecos', pips == [page.evaluate('CARS[cup.car].base[0]'), 2, 2], pips)
    check('sin llaves no se compra', page.evaluate('cup.keys===1&&cup.up[0]===2'))
    gains = page.evaluate("UPGRADES.map((_,i)=>{const u=[...NO_UPGRADES];u[i]=4;return JSON.stringify(makeTune(u,1))!==JSON.stringify(makeTune(NO_UPGRADES,1))})")
    check('las seis mejoras cambian algo', all(gains))


def test_saved_cup(page):
    page.evaluate("mode=1;goHome()")
    begin(page)
    page.evaluate('count=0')
    page.tap('#pause')
    page.tap('#go')
    check('la pausa conserva la carrera', page.evaluate("state==='race'&&!paused"))
    finish_race(page)
    saved = page.evaluate('JSON.stringify(cup)')
    page.reload(wait_until='domcontentloaded')
    expose(page)
    page.wait_for_timeout(300)
    shot(page, 'seguir')
    page.tap('#go')
    check('el campeonato sigue al reabrir', page.evaluate('JSON.stringify(cup)') == saved)
    page.evaluate("""store.set('cup','{"order":[1,2');goHome()""")
    check('guardado dañado: se empieza de cero', page.evaluate("cup===null&&$('go').textContent==='Empezar campeonato'"))
    page.evaluate("""store.set('cup','{"order":[99],"race":0}');goHome()""")
    check('guardado de otra versión: no rompe', page.evaluate("$('go').textContent==='Empezar campeonato'"))


def test_menu(page):
    page.reload(wait_until='domcontentloaded')
    expose(page)
    page.wait_for_timeout(300)
    check('recuerda modo y dificultad', page.evaluate('mode===1&&level===0'))
    page.tap('#modes button:nth-child(1)')
    page.tap('#tracks button[data-i="2"]')
    begin(page)
    check('carrera suelta en el circuito elegido', page.evaluate("track.name==='Puerto Blanco'&&cup===null&&state==='race'"))
    page.evaluate('goHome()')
    page.set_viewport_size({'width': 780, 'height': 360})
    page.wait_for_timeout(200)
    check('menú apaisado: se llega a todo', page.evaluate("(()=>{const m=$('menu');m.scrollTop=0;const a=$('title').getBoundingClientRect().top>=0;m.scrollTop=9999;return a&&$('swap').getBoundingClientRect().bottom<=innerHeight})()"))


def test_rivals(page):
    res = page.evaluate(RIVALS)
    check('más dificultad, rivales más rápidos', res[0]['t'] > res[1]['t'] > res[2]['t'], res)
    check('los rivales también se estrellan', res[0]['crashes'] > 0 and res[1]['crashes'] > 0)
    check('todos terminan en todos los circuitos', all(r['out'] == 0 for r in res))


def test_offline(page):
    page.evaluate("document.fonts.load('20px \"Jersey 10\"')")
    check('la letra va dentro del juego', page.evaluate("[...document.fonts].some(f=>f.status==='loaded')"))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--no-sandbox'])
        context = browser.new_context(viewport={'width': 390, 'height': 760}, has_touch=True, is_mobile=True, device_scale_factor=2)
        context.add_init_script(SEED)
        page, errors, requests = context.new_page(), [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') and '//127.0.0.1' not in r.url else None)
        url = serve()
        page.goto(url, wait_until='domcontentloaded')
        expose(page)
        page.wait_for_timeout(500)
        shot(page, 'menu')
        test_offline(page)
        test_touch(context, page)
        test_keyboard(page)
        test_pads_fit(page)
        test_crash(page)
        test_records(page)
        test_details(page)
        test_hud(page)
        test_csp(page)
        test_restart(page)
        test_tracks(page)
        test_jumps(page)
        test_cones(page)
        test_podium(page)
        test_stamp(page)
        test_elimination(page)
        test_music(page)
        test_signals(page)
        test_demo(page)
        test_loss(page)
        test_random(page)
        test_pickups(page)
        test_effects(page)
        test_covers_and_night(page)
        test_cars(page)
        test_cup(page)
        test_saved_cup(page)
        test_menu(page)
        test_rivals(page)
        check('no pide nada a internet', not requests, requests)
        check('sin errores de JavaScript', not errors, errors)
        browser.close()
        test_autoplay(p, url)
    print(f'\n{len(failed)} fallos')
    sys.exit(bool(failed))


main()
