"""Pruebas de Minibólidos en el navegador, sobre el juego ya montado (www/index.html).
Uso: npm run build && python3 tests/test_game.py   (CHROME=/ruta usa un Chrome ya instalado)"""
import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

URL = (pathlib.Path(__file__).parent.parent / 'www' / 'index.html').as_uri()
SHOTS = os.environ.get('SHOTS')
failed = []


def check(name, ok, extra=''):
    print('PASS' if ok else 'FAIL', name, extra)
    if not ok:
        failed.append(name)


def shot(page, name):
    if SHOTS:
        page.screenshot(path=os.path.join(SHOTS, name + '.png'))


ALONE = """()=>{mode=0;goHome();loadTrack(0);state='race';count=0;paused=true;track.me.human=true;track.cars=[track.me];$('menu').hidden=true;$('pads').hidden=$('hud').hidden=false;}"""
AIM = """([v,a])=>{const m=track.me,p=track.pts[10];Object.assign(m,{idx:10,prog:10,ang:p.ang+a,x:p.x+p.nx*88*Math.sign(a),y:p.y+p.ny*88*Math.sign(a),spin:0,boost:0,safe:0});m.vx=v*Math.cos(m.ang);m.vy=v*Math.sin(m.ang);cam.x=m.x;cam.y=m.y;}"""
RUN = "s=>{for(let i=0;i<Math.round(s*120);i++)tick(STEP)}"
AUTOPILOT = "()=>{humanControl=()=>aiControl(track.me);count=0;for(let i=0;i<120*200&&state==='race';i++)tick(STEP)}"
FITS = "[...document.querySelectorAll('#panel button,#table li')].filter(e=>e.offsetParent).every(e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1)"
PADS_FIT = "(()=>{const b=['steer','brake','gas'].map(i=>$(i).getBoundingClientRect());return b[0].left>=0&&b[0].width>=100&&b[0].right<b[1].left&&b[1].right<b[2].left&&b[2].right<=innerWidth&&b.every(x=>x.bottom<=innerHeight)})()"
RIVALS = """()=>LEVELS.map((_,l)=>{level=l;let sum=0,n=0,crashes=0,out=0;for(let rep=0;rep<4;rep++)for(let t=0;t<TRACKS.length;t++){loadTrack(t);track.cars=track.cars.filter(c=>c!==track.me);state='race';const was=new Set();for(let i=0;i<120*200&&track.cars.some(c=>!c.done);i++){tick(STEP);for(const c of track.cars){if(c.wreck&&!was.has(c)){crashes++;was.add(c)}if(!c.wreck)was.delete(c)}}for(const c of track.cars){if(c.done){sum+=c.done;n++}else out++}}return {t:+(sum/n).toFixed(1),crashes,out}})"""


def test_touch(context, page):
    page.tap('#go')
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


def test_cup(page):
    page.tap('#modes button:nth-child(2)')
    page.tap('#levels button:nth-child(1)')
    page.tap('#go')
    names, total = [], page.evaluate('TRACKS.length')
    for i in range(total):
        names.append(page.evaluate('track.name'))
        page.evaluate(AUTOPILOT)
        page.wait_for_timeout(1500)
        pts = page.evaluate('cup.points')
        check(f'carrera {i + 1}: puntos repartidos', sum(pts) == 22 * (i + 1), pts)
        check('  textos dentro de sus cajas', page.evaluate(FITS))
        shot(page, f'tabla{i + 1}')
        if i < total - 1:
            page.tap('#go')
    check('corre todos los circuitos en orden', names == page.evaluate('TRACKS.map(t=>t.name)'), names)
    check('campeonato terminado', page.evaluate('cup.over'))
    page.tap('#go')
    check('campeonato nuevo a cero', page.evaluate('cup.race===0&&cup.points.every(x=>x===0)'))
    page.evaluate('count=0')
    page.tap('#pause')
    page.tap('#go')
    check('la pausa conserva la carrera', page.evaluate("state==='race'&&!paused"))
    page.tap('#pause')
    page.tap('#quit')
    check('salir borra el campeonato', page.evaluate("cup===null&&state==='menu'"))


def test_menu(page):
    page.reload(wait_until='domcontentloaded')
    page.wait_for_timeout(300)
    check('recuerda modo y dificultad', page.evaluate('mode===1&&level===0'))
    page.tap('#modes button:nth-child(1)')
    page.tap('#tracks button:nth-child(3)')
    page.tap('#go')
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
        page, errors, requests = context.new_page(), [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') else None)
        page.goto(URL, wait_until='domcontentloaded')
        page.wait_for_timeout(500)
        shot(page, 'menu')
        test_offline(page)
        test_touch(context, page)
        test_keyboard(page)
        test_pads_fit(page)
        test_crash(page)
        test_cup(page)
        test_menu(page)
        test_rivals(page)
        check('no pide nada a internet', not requests, requests)
        check('sin errores de JavaScript', not errors, errors)
        browser.close()
    print(f'\n{len(failed)} fallos')
    sys.exit(bool(failed))


main()
