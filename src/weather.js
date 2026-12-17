// Weather: cloud cover, rain, storms (lightning), fog and wind. Set by hand, or follow the weather in Brisbane right now.
import { weatherPicture } from './weatherpic.js';
import * as THREE from 'three';
import { LITE } from './device.js';

// The Bureau of Meteorology refuses requests made by programs, so the figures come from Open-Meteo (open data, no key, only the fixed Brisbane location is sent).
const FIELDS = 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m';
const LIVE_URL = `https://api.open-meteo.com/v1/forecast?latitude=-27.47&longitude=153.02&current=${FIELDS}&hourly=${FIELDS}&past_days=1&forecast_days=7&timezone=Australia%2FBrisbane`;
const CACHE = 'btel.weather.cache', DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
// Brisbane long-term averages by month (approximate): mean maximum, mean minimum, days with rain, cloud share
const CLIMATE = [[30.2, 21.5, 8.6, 0.5], [29.9, 21.3, 9.2, 0.52], [28.9, 20.0, 9.3, 0.48], [27.1, 17.3, 6.7, 0.4], [24.4, 13.5, 6.0, 0.36], [21.9, 11.7, 5.4, 0.34], [21.9, 10.2, 3.8, 0.28], [23.2, 10.7, 3.7, 0.26], [25.7, 13.7, 4.2, 0.28], [27.1, 16.3, 6.5, 0.38], [28.0, 18.7, 7.4, 0.44], [29.3, 20.3, 9.0, 0.48]];
const WMO = c => c == null ? '' : c === 0 ? 'Clear' : c === 1 ? 'Mostly clear' : c === 2 ? 'Partly cloudy' : c === 3 ? 'Overcast' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Thunderstorm';
export const brisbaneNow = () => new Date(Date.now() + 10 * 3600e3);       // read its UTC fields as Brisbane local time (UTC+10, no daylight saving)
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp01 = v => Math.max(0, Math.min(1, v));

export function buildWeather(scene, camera) {
  const state = { cloud: 0.25, rain: 0, storm: 0, fog: 0, wind: 0.2 }, target = { ...state }, manual = { ...state };
  const W = { state, mode: 'manual', status: 'Weather set by hand.', flash: 0, details: null, short: '' };

  // ---- cloud deck
  // The clouds are a layer 900 m thick with its flat base at 1900 m. The picture card walks each line of sight through the layer in a few steps,
  // so the clouds have rounded tops, flat grey bases and a sunny side, and they drift with the wind. Their shapes come from one small noise picture that repeats every 50 km.
  const cloudNoise = (() => {
    const N = LITE ? 256 : 512, d = new Uint8Array(N * N * 4); let sd = 77; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
    const layer = n => { const g = new Float32Array(n * n).map(rnd); return (x, y) => { const fx = x * n, fy = y * n, ix = Math.floor(fx), iy = Math.floor(fy); let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const x0 = ix % n, x1 = (ix + 1) % n, y0 = iy % n * n, y1 = (iy + 1) % n * n, A = g[y0 + x0], B = g[y0 + x1], C = g[y1 + x0], D = g[y1 + x1]; return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v; }; };
    const fbm = () => { const L = [8, 16, 32, 64, 128].filter(n => n * 2 <= N).map(layer); return (x, y) => { let a = 0.5, t = 0; for (const l of L) { t += a * l(x, y); a *= 0.5; } return t; }; }, A = fbm(), B = fbm();
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) { d[i] = Math.round(A(x / N, y / N) * 255); d[i + 1] = Math.round(B(x / N, y / N) * 255); d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  })();
  const CU = { uN: { value: cloudNoise }, uCover: { value: 0 }, uT: { value: 0 }, uDark: { value: 0 }, uFlash: { value: 0 }, uLit: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.5, 0.55, 0.62) }, uSun: { value: new THREE.Vector2(1, 0) }, uCam: { value: new THREE.Vector3() } };
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: CU, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, defines: { STEPS: LITE ? 6 : 48 },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uN; uniform float uCover, uT, uDark, uFlash; uniform vec3 uLit, uShade, uCam; uniform vec2 uSun; varying vec3 vW;
      const float BASE = 1900.0, THICK = 900.0;
      vec2 at(vec2 xz){ return xz * 0.00005 + vec2(uT * 0.0034, uT * 0.0012); }      // one noise picture covers 20 km; the wind carries it
      float field(vec2 xz){ vec2 p = at(xz); return texture2D(uN, p).r + 0.26 * (texture2D(uN, p * 3.7 + uT * 0.0015).g - 0.5) + 0.10 * (texture2D(uN, p * 11.0 - uT * 0.002).r - 0.5); }      // big shapes, then lumps, then crumbs
      void main(){
        vec3 dir = normalize(vW - uCam); float up = max(abs(dir.y), 0.03), reach = min(THICK / up, 9000.0), dt = reach / float(STEPS);
        float th = 0.70 - 0.43 * uCover - 0.2 * smoothstep(0.8, 1.0, uCover);      // how much of the sky the clouds fill: about 1 part in 6 at cover 0.25, half at 0.5, all of it at 1
        vec3 from = dir.y >= 0.0 ? vW : vW - dir * reach;      // seen from above, the walk starts at the top of the layer
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec3 col = vec3(0.0); float al = 0.0;
        for (int i = 0; i < STEPS; i++) {
          vec3 q = from + dir * ((float(i) + jit) * dt); float hr = (q.y - BASE) / THICK, d = field(q.xz), top = sqrt(smoothstep(th, th + 0.24, d));      // top: how tall the cloud is here (0 to 1)
          float in1 = smoothstep(0.0, 0.07, top - hr) * step(-0.02, hr); if (in1 <= 0.0) continue;
          float a = 1.0 - exp(-in1 * dt * 0.007), sunny = (d - texture2D(uN, at(q.xz + uSun * 220.0)).r - 0.26 * (texture2D(uN, at(q.xz + uSun * 220.0) * 3.7 + uT * 0.0015).g - 0.5)) * 3.2;      // denser towards the sun: this side is in shade
          float sh = clamp(0.40 + 0.55 * clamp(hr / max(top, 0.08), 0.0, 1.0) + sunny - 0.25 * smoothstep(th + 0.2, th + 0.7, d), 0.0, 1.0);      // bright tops, grey bases, heavy middles
          vec3 c = mix(uShade, uLit, sh) * (1.0 - 0.62 * uDark * smoothstep(th, th + 0.3, d));
          col += (1.0 - al) * a * c; al += (1.0 - al) * a; if (al > 0.97) break;
        }
        if (al < 0.004) discard;
        col = col / al + uFlash * vec3(0.8, 0.85, 1.0) * (0.4 + 0.6 * texture2D(uN, vW.xz * 0.0003 + uT).g);
        float fade = (1.0 - smoothstep(16000.0, 40000.0, length(vW.xz - uCam.xz))) * (1.0 - smoothstep(5000.0, 12000.0, uCam.y));      // from high up the map is clear of clouds
        gl_FragColor = vec4(col, al * fade * 0.97);
      }`,
  }));
  clouds.position.y = 1900; clouds.renderOrder = -1; clouds.frustumCulled = false; clouds.name = 'clouds'; scene.add(clouds);

  // ---- rain: streaks in a box that follows the camera
  const NR = 9000, rp = new Float32Array(NR * 6), re = new Float32Array(NR * 2);
  for (let i = 0; i < NR; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); rp.set([x, y, z, x, y, z], i * 6); re[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('end', new THREE.BufferAttribute(re, 1));
  // what is overhead: the surroundings seen straight from above, drawn as heights. Below a roof, a bridge, the ground over a tunnel or a tree no rain is drawn
  const CW = 190, CN = LITE ? 256 : 512, cover = new THREE.WebGLRenderTarget(CN, CN, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), above = new THREE.OrthographicCamera(-CW / 2, CW / 2, CW / 2, -CW / 2, 1, 900); above.up.set(0, 0, -1);
  const heights = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float vY; void main(){ vec3 transformed = position; vec4 w = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n w = instanceMatrix * w;\n#endif\n w = modelMatrix * w; vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vY + 100.0, 0.0, 0.0, 1.0); }' });
  let gl = null, coverT = 0, coverN = 0; const at = new THREE.Vector3(1e9, 0, 0), hide = [], noCar = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -99, 0), old = new THREE.Color();
  function lookDown() {
    const c = camera.position; at.copy(c); above.position.set(c.x, c.y + 420, c.z); above.lookAt(c.x, c.y, c.z); above.updateMatrixWorld(); hide.length = 0; const APP = window.APP, cars = new Set(); for (const T of APP?.sim?.trains || []) for (const q of T.model.cars) cars.add(q.obj);
    const walk = o => { if (!o.visible) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (cars.has(o) || o.name === 'people' || (o.isMesh || o.isLine || o.isPoints || o.isSprite) && (!o.isMesh || m?.transparent || m?.blending === THREE.AdditiveBlending || m?.side === THREE.BackSide || Object.prototype.hasOwnProperty.call(o, 'onBeforeRender'))) { o.visible = false; hide.push(o); return; } for (const k of o.children) walk(k); }; walk(scene);
    const rt = gl.getRenderTarget(), bg = scene.background, sh = gl.shadowMap.needsUpdate, al = gl.getClearAlpha(), au = gl.shadowMap.autoUpdate; gl.getClearColor(old); scene.background = null; scene.overrideMaterial = heights; gl.shadowMap.autoUpdate = gl.shadowMap.needsUpdate = false; gl.setRenderTarget(cover); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, above);
    gl.setRenderTarget(rt); gl.setClearColor(old, al); scene.overrideMaterial = null; scene.background = bg; gl.shadowMap.needsUpdate = sh; gl.shadowMap.autoUpdate = au; for (const o of hide) o.visible = true; RU.uC.value.set(c.x, c.z, CW); coverN++;
  }
  const RU = { uCover: { value: cover.texture }, uC: { value: new THREE.Vector3(0, 0, CW) }, uCar: { value: [noCar.clone(), noCar.clone(), noCar.clone()] }, uLen: { value: [0, 0, 0] }, uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSlant: { value: new THREE.Vector2() }, uAlpha: { value: 0 }, uCol: { value: new THREE.Color(0.8, 0.85, 0.9) } };
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
    uniforms: RU, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute float end; uniform float uT; uniform vec3 uCam; uniform vec2 uSlant; uniform sampler2D uCover; uniform vec3 uC; uniform mat4 uCar[3]; uniform float uLen[3]; varying float vA;
      void main(){ vec3 box = vec3(150.0, 90.0, 150.0), p = position * box; float sp = 26.0 + 14.0 * fract(position.x * 37.0);
        p.y -= uT * sp; p.xz += uSlant * uT * sp;
        p = uCam + mod(p - uCam, box) - box * 0.5; float len = 1.1 + 1.6 * fract(position.z * 91.0);
        bool dry = false; vec2 q = vec2(p.x - uC.x, uC.y - p.z) / uC.z + 0.5; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) dry = p.y < texture2D(uCover, q).r - 100.0 - 0.35;
        for (int i = 0; i < 3; i++) { vec3 c = (uCar[i] * vec4(p, 1.0)).xyz; if (uLen[i] > 0.0 && abs(c.x) < 1.75 && c.y > -0.5 && c.y < 4.4 && abs(c.z) < uLen[i]) dry = true; }
        if (dry) { vA = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        p += vec3(-uSlant.x, 1.0, -uSlant.y) * len * end; vA = 1.0 - end * 0.7;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'uniform float uAlpha; uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, uAlpha * vA); }',
  }));
  rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 5; scene.add(rain);

  // the map of roofs follows the camera; the cars around the camera are passed on every frame, because they move
  const roofs = () => {
    const c = camera.position, now = performance.now(); if (gl && (Math.hypot(c.x - at.x, c.z - at.z) > 10 && now - coverT > 220 || Math.abs(c.y - at.y) > 60 || now - coverT > 4000)) { coverT = now; lookDown(); }
    let n = 0; for (const T of window.APP?.sim?.trains || []) for (const q of T.model.cars) if (n < 3 && q.obj.visible && q.obj.position.distanceToSquared(c) < 324) { q.obj.updateWorldMatrix(true, false); RU.uCar.value[n].copy(q.obj.matrixWorld).invert(); RU.uLen.value[n++] = q.len / 2 + 0.6; } for (; n < 3; n++) RU.uLen.value[n] = 0;
  };
  // ---- control
  W.set = v => { for (const k of Object.keys(state)) if (v && typeof v[k] === 'number') manual[k] = clamp01(v[k]); if (W.mode === 'manual') { Object.assign(target, manual); Object.assign(state, manual); } };
  let liveTimer = 0, liveBusy = false, data = null, failed = false, dioMinutes = null, dioReal = true, lastPick = '';
  try { data = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) { data = null; }
  const row = (o, i) => ({ temp: o.temperature_2m[i], feels: o.apparent_temperature[i], hum: o.relative_humidity_2m[i], mm: o.precipitation[i], code: o.weather_code[i], cloud: o.cloud_cover[i], hpa: o.pressure_msl[i], wind: o.wind_speed_10m[i], dir: o.wind_direction_10m[i], gust: o.wind_gusts_10m[i] });
  const typical = (d, hour) => {                     // no data: predict from the month's averages, the same way all day
    const m = d.getUTCMonth(), c = CLIMATE[m], day = Math.floor(d.getTime() / 864e5), wet = hash(day) < c[2] / 30, summer = m >= 9 || m <= 2;
    const storm = wet && summer && hour >= 14 && hour <= 20 && hash(day + 0.5) < 0.45, raining = wet && (storm || hash(day * 24 + hour) < 0.4);
    const temp = (c[0] + c[1]) / 2 + (c[0] - c[1]) / 2 * Math.cos((hour - 14) / 24 * 6.283) - (wet ? 1.5 : 0), cloud = Math.round(100 * clamp01(c[3] + (wet ? 0.35 : -0.1) + (hash(day * 7 + (hour >> 2)) - 0.5) * 0.4));
    return { temp, feels: temp + (summer ? 1.5 : -0.5), hum: wet ? 78 : summer ? 62 : 52, mm: storm ? 6 : raining ? 1.2 : 0, code: storm ? 95 : raining ? 61 : cloud > 80 ? 3 : cloud > 40 ? 2 : cloud > 15 ? 1 : 0, cloud, hpa: 1015, wind: 8 + 12 * hash(day + hour * 0.01) + (hour > 11 && hour < 19 ? 6 : 0) + (storm ? 20 : 0), dir: summer ? 110 : 200, gust: null };
  };
  const use = (r, label, kind) => {
    const mmh = r.mm || 0, code = r.code;
    target.cloud = clamp01((r.cloud ?? 30) / 100); target.rain = mmh > 0 ? clamp01(0.18 + Math.pow(mmh / 12, 0.6)) : (code >= 51 && code <= 67) || (code >= 80 && code <= 82) ? 0.2 : 0;
    target.storm = code >= 95 ? 0.8 : 0; target.fog = code === 45 || code === 48 ? 0.7 : 0; target.wind = clamp01((r.wind || 0) / 50);
    if (target.rain > 0.1) target.cloud = Math.max(target.cloud, 0.75); if (target.storm > 0) target.cloud = Math.max(target.cloud, 0.9);
    const dir = r.dir == null ? '' : COMPASS[Math.round(r.dir / 22.5) % 16] + ' ';
    W.details = { kind, label, text: WMO(code), temp: r.temp, feels: r.feels, humidity: r.hum, rain: mmh, cloud: r.cloud, pressure: r.hpa, wind: r.wind, windDir: dir.trim(), gust: r.gust };
    W.short = `${Math.round(r.temp)} °C · ${WMO(code)} · wind ${dir}${Math.round(r.wind)} km/h` + (mmh > 0 ? ` · rain ${mmh.toFixed(1)} mm/h` : '');
    W.status = `${label} ${WMO(code)}, ${Math.round(r.temp)} °C` + (r.feels != null ? ` (feels like ${Math.round(r.feels)} °C)` : '') + `. Cloud ${Math.round(r.cloud)}%. Rain ${mmh.toFixed(1)} mm an hour. Wind ${dir}${Math.round(r.wind)} km/h` + (r.gust != null ? `, gusts ${Math.round(r.gust)} km/h` : '') + '.' + (r.hum != null ? ` Humidity ${Math.round(r.hum)}%.` : '') + (r.hpa != null && kind !== 'typical' ? ` Pressure ${Math.round(r.hpa)} hPa.` : '') + (kind === 'typical' ? '' : ' Source: Open-Meteo.');
  };
  const pick = () => {                               // choose the figures for the time shown in the diorama
    if (W.mode !== 'live') return;
    const now = brisbaneNow(), nowMin = now.getUTCHours() * 60 + now.getUTCMinutes(), m = dioMinutes == null ? nowMin : dioMinutes, hour = Math.floor(m / 60) % 24, atNow = dioReal || Math.abs(m - nowMin) < 25;
    const key = hour + ':' + atNow + ':' + (data ? data.at : 0) + ':' + failed; if (key === lastPick) return; lastPick = key;
    const hh = String(hour).padStart(2, '0') + ':00', fresh = data && Date.now() - data.at < 3 * 3600e3;
    if (data && atNow && fresh && !failed) return use(data.current, 'Brisbane now:', 'live');
    if (data) {                                       // otherwise read the hourly forecast for that hour of today
      const stamp = now.toISOString().slice(0, 11) + hh, i = data.hourly.time.indexOf(stamp);
      if (i >= 0 && data.hourly.temperature_2m[i] != null) { const f = new Date(data.at + 10 * 3600e3); return use(row(data.hourly, i), failed || !fresh ? `No connection. Forecast for ${hh} (fetched ${DAYS[f.getUTCDay()]} ${String(f.getUTCHours()).padStart(2, '0')}:${String(f.getUTCMinutes()).padStart(2, '0')}):` : `Forecast for ${hh} today:`, 'forecast'); }
    }
    use(typical(now, hour), `${failed ? 'No connection. ' : ''}Predicted from ${MONTHS[now.getUTCMonth()]} averages for ${hh}:`, 'typical');
  };
  const fetchLive = async () => {
    if (liveBusy) return; liveBusy = true;
    try {
      const j = await (await fetch(LIVE_URL, { cache: 'no-store' })).json(); if (!j.current || j.current.temperature_2m == null) throw new Error('no data');
      const c = { ...j.current }; c.precipitation = (c.precipitation || 0) * (3600 / (c.interval || 900));      // to mm an hour
      data = { at: Date.now(), current: row({ temperature_2m: [c.temperature_2m], apparent_temperature: [c.apparent_temperature], relative_humidity_2m: [c.relative_humidity_2m], precipitation: [c.precipitation], weather_code: [c.weather_code], cloud_cover: [c.cloud_cover], pressure_msl: [c.pressure_msl], wind_speed_10m: [c.wind_speed_10m], wind_direction_10m: [c.wind_direction_10m], wind_gusts_10m: [c.wind_gusts_10m] }, 0), hourly: j.hourly };
      failed = false; try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch (e) {}
    } catch (e) { failed = true; }
    finally { liveBusy = false; lastPick = ''; pick(); }
  };
  // the report on the main panel: conditions for the time shown, then the next hours
  // the figures shown big: the temperature, what it is like, and the state the picture is drawn from. Set by hand: the month's usual temperature for the hour shown.
  const sayState = s => s.storm > 0.05 ? 'Thunderstorm' : s.rain > 0.5 ? 'Heavy rain' : s.rain > 0.2 ? 'Rain' : s.rain > 0.02 ? 'Light rain' : s.fog > 0.15 ? 'Fog' : s.cloud > 0.8 ? 'Overcast' : s.cloud > 0.45 ? 'Mostly cloudy' : s.cloud > 0.15 ? 'Partly cloudy' : 'Clear';
  W.now = () => {
    const now = brisbaneNow(), min = dioMinutes == null ? now.getUTCHours() * 60 + now.getUTCMinutes() : dioMinutes, night = min < 310 || min >= 1115, d = W.details;
    if (W.mode === 'live' && d) return { temp: d.temp, text: !night && d.text === 'Clear' ? 'Sunny' : d.text, night, s: target, d };
    if (W.mode === 'live') return { temp: null, text: 'Fetching the weather in Brisbane', night, s: target, d: null };
    const c = CLIMATE[now.getUTCMonth()], wet = manual.rain > 0.02 || manual.storm > 0.05; return { temp: (c[0] + c[1]) / 2 + (c[0] - c[1]) / 2 * Math.cos((min / 60 - 14) / 24 * 6.283) - (wet ? 2.5 : manual.cloud > 0.8 ? 1 : 0), text: !night && sayState(manual) === 'Clear' ? 'Sunny' : sayState(manual), night, s: manual, d: null };
  };
  W.big = size => { const n = W.now(), p = v => Math.round(v * 12) / 12, s = { cloud: p(n.s.cloud), rain: p(n.s.rain), storm: p(n.s.storm), fog: p(n.s.fog) }, t = n.temp == null ? '' : Math.round(n.temp), key = [JSON.stringify(s), t, n.text, n.night, size].join(); const B = W._big || (W._big = {}), o = B[size] || (B[size] = {}); if (o.k !== key) { o.k = key; o.v = `<div class="wx-big">${weatherPicture(s, n.night, size)}<div><span class="wx-t">${t === '' ? '–' : t + '°'}</span><span class="wx-c">${n.text}</span></div></div>`; } return o.v; };
  W.report = () => {
    const d = W.details, big = W.big(76);
    if (W.mode !== 'live' || !d) return W.mode === 'live' ? big : big + `Wind about ${Math.round(manual.wind * 50)} km/h, cloud ${Math.round(manual.cloud * 100)}%<br><i>Weather set by hand. The temperature is the usual one for ${MONTHS[brisbaneNow().getUTCMonth()]}. Click to change.</i>`;
    let next = ''; if (data && d.kind !== 'typical') { const now = brisbaneNow(), base = dioMinutes == null ? now.getUTCHours() : Math.floor(dioMinutes / 60), i0 = data.hourly.time.indexOf(now.toISOString().slice(0, 11) + String(base % 24).padStart(2, '0') + ':00'); if (i0 >= 0) next = [3, 6, 9].map(k => i0 + k).filter(i => data.hourly.temperature_2m[i] != null).map(i => `<tr><td>${data.hourly.time[i].slice(11)}</td><td>${Math.round(data.hourly.temperature_2m[i])} °C</td><td>${WMO(data.hourly.weather_code[i])}</td></tr>`).join(''); }
    return big + [d.feels != null && `Feels like ${Math.round(d.feels)} °C`, d.humidity != null && `humidity ${Math.round(d.humidity)}%`].filter(Boolean).join(', ') + `<br>Wind ${d.windDir} ${Math.round(d.wind)} km/h` + (d.gust != null ? `, gusts ${Math.round(d.gust)}` : '') + `<br>Rain ${d.rain.toFixed(1)} mm an hour` + (next ? `<table>${next}</table>` : '') + `<br><i>${d.label.replace(/:$/, '')}</i>`;
  };
  W.setClock = (minutes, real) => { dioMinutes = minutes; dioReal = real; };
  W.setMode = m => { W.mode = m === 'live' ? 'live' : 'manual'; lastPick = ''; if (W.mode === 'live') { W.status = 'Fetching the weather in Brisbane…'; liveTimer = 0; pick(); fetchLive(); } else { W.status = 'Weather set by hand.'; W.details = null; W.short = ''; Object.assign(target, manual); Object.assign(state, manual); } };

  let t = 0, nextFlash = 8, flashT = -1;
  W.update = dt => {
    t += dt;
    if (W.mode === 'live') { liveTimer += dt; if (liveTimer > 600) { liveTimer = 0; fetchLive(); } pick(); const k = Math.min(1, dt * 0.25); for (const key of Object.keys(state)) state[key] += (target[key] - state[key]) * k; }
    CU.uT.value += dt * (0.25 + 2.2 * state.wind); RU.uT.value = t;
    if (state.storm > 0.05) { nextFlash -= dt; if (nextFlash < 0) { nextFlash = (3 + Math.random() * 14) / (0.3 + state.storm); flashT = 0; W.onFlash?.(); } } else flashT = -1;
    if (flashT >= 0) { flashT += dt; W.flash = flashT < 0.07 ? 1 : flashT < 0.14 ? 0.15 : flashT < 0.2 ? 0.8 : flashT < 0.5 ? 0.8 * (1 - (flashT - 0.2) / 0.3) : 0; if (flashT > 0.5) flashT = -1; } else W.flash = 0;
  };
  // called after the sun and sky are set for this frame
  W.apply = ({ sun, hemi, sky, renderer, day, night, sunDir }) => {
    gl = renderer;
    const cover = THREE.MathUtils.smoothstep(Math.max(state.cloud, state.rain * 0.9, state.storm), 0.3, 0.95), dark = Math.max(state.storm, state.rain * 0.6);
    CU.uCover.value = Math.max(state.cloud, state.rain > 0.05 ? 0.8 : 0, state.storm > 0.05 ? 0.92 : 0); CU.uDark.value = dark; CU.uFlash.value = W.flash * 2.5; CU.uCam.value.copy(camera.position); clouds.position.x = camera.position.x; clouds.position.z = camera.position.z;
    CU.uSun.value.set(sunDir.x, sunDir.z);
    const warm = sun.color, b = 0.05 + 1.5 * day;
    CU.uLit.value.setRGB(b * (0.6 + 0.4 * warm.r), b * (0.6 + 0.4 * warm.g), b * (0.62 + 0.38 * warm.b)).lerp(new THREE.Color(0.03, 0.05, 0.13), night * 0.92);      // at night the city lights the cloud base faintly
    CU.uShade.value.setRGB(b * 0.42, b * 0.46, b * 0.54).lerp(new THREE.Color(0.012, 0.02, 0.06), night * 0.92);
    sun.intensity *= 1 - 0.9 * cover; hemi.intensity *= 1 + (2.2 * cover - 0.9 * dark * cover) * day + W.flash * 6;
    hemi.color.lerp(new THREE.Color(0.8, 0.84, 0.9), cover * 0.7); 
    for (const s of sky) { const u = s.material.uniforms; u.turbidity.value = 2.2 + 16 * cover; u.rayleigh.value *= 1 - 0.6 * cover; if (u.uBlue) u.uBlue.value *= (1 - cover) * (1 - Math.min(1, state.fog * 1.6)); }
    const grey = new THREE.Color(0.66, 0.69, 0.73).multiplyScalar((0.04 + 0.96 * day) * (1 - 0.45 * dark));
    scene.fog.color.lerp(grey, Math.max(cover * 0.85, state.fog)); if (W.flash > 0) scene.fog.color.lerp(new THREE.Color(0.8, 0.85, 1), W.flash * 0.35);
    scene.fog.density = 0.00007 + state.fog * state.fog * 0.0016 + state.rain * 0.00028 + cover * 0.00003;
    renderer.toneMappingExposure *= 1 - 0.14 * dark;
    scene.environmentIntensity = (0.15 + 0.75 * day) * (1 - 0.4 * cover);
    rain.visible = state.rain > 0.02;
    if (rain.visible) { rg.setDrawRange(0, Math.round(NR * Math.min(1, 0.15 + state.rain)) * 2); RU.uAlpha.value = (0.16 + 0.3 * state.rain) * (0.35 + 0.65 * day); RU.uCam.value.copy(camera.position); RU.uAlpha.value *= 1 - 0.98 * (window.APP?.tunnelDark || 0); roofs(); RU.uSlant.value.set(0.1 + 0.55 * state.wind, 0.05 + 0.2 * state.wind); }
  };
  return W;
}
