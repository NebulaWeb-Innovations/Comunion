// Comunión · Compositor único: publicación, historia, testimonio, pedir oración e iniciar rosario.
// Guárdalo como assets/composer.js. Se carga después de perfil.js y antes de app.js (ver index.html).
// Uso: CP.open('post' | 'historia' | 'testimonio' | 'intencion' | 'circulo')
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const ic = (n, k = 'w-4 h-4') => `<i data-lucide="${n}" class="${k}"></i>`;
  const say = t => {
    const e = document.createElement('div');
    e.className = 'fixed left-1/2 -translate-x-1/2 z-[120] bg-card border rounded-xl shadow-lg px-4 py-3 text-sm font-medium';
    e.style.bottom = 'calc(6rem + env(safe-area-inset-bottom,0px))';
    e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2800);
  };

  const KINDS = {
    post: { title: 'Nueva publicación', cta: 'Compartir', icon: 'image-plus', hue: '#d4a017', media: 'req', fmt: true, max: 500, ph: 'Escribe un pie de foto… ¿qué quieres compartir con la comunidad?', note: 'Visible para toda la comunidad', ni: 'users', pickT: 'Elige una foto para compartir', pickS: 'Arrastra una imagen aquí o elígela de tu galería.', ok: 'Publicación compartida', jpg: 220000 },
    historia: { title: 'Nueva historia', cta: 'Subir', icon: 'plus', hue: '#a78bfa', media: 'req', fmt: false, max: 200, ph: 'Añade unas palabras a tu historia…', note: 'Desaparece en 24 horas', ni: 'clock', pickT: 'Sube una foto a tu historia', pickS: 'Se verá en vertical durante 24 horas.', ok: 'Historia subida (dura 24 h)', jpg: 240000 },
    testimonio: { title: 'Compartir testimonio', cta: 'Publicar', icon: 'sparkles', hue: '#2dd4bf', media: 'opt', fmt: true, max: 500, ph: 'Cuéntanos cómo actuó Dios en tu vida…', note: 'Se publica en el inicio con la etiqueta Testimonio', ni: 'sparkles', pickT: 'Una foto para tu testimonio', pickS: 'Es opcional: también puedes continuar solo con texto.', ok: 'Testimonio publicado en Publicaciones', jpg: 220000 },
    reel: { title: 'Nuevo reel', cta: 'Compartir', icon: 'film', hue: '#38bdf8', media: 'video', max: 300, ph: 'Escribe un pie para tu reel…', note: 'Se verá en Publicaciones y en Reels', ni: 'film', pickT: 'Sube un video corto', pickS: 'Hasta 90 segundos. Se ve mejor en vertical.', ok: 'Reel compartido' },
    intencion: { title: 'Pedir oración', cta: 'Publicar', icon: 'hand', hue: '#fb7185', media: 'none', max: 500, ph: 'Escribe tu intención. La comunidad rezará contigo…', note: 'Aparece en el Muro de intenciones', ni: 'hand', ok: 'Intención publicada' },
    circulo: { title: 'Iniciar rosario', cta: 'Crear círculo', icon: 'flame', hue: '#f59e0b', media: 'none', max: 300, ph: '¿Por quién o por qué rezarán juntos?', note: 'Otras personas podrán unirse al círculo', ni: 'users', ok: 'Círculo creado' }
  };
  const ALIAS = { prayer: 'intencion', testimony: 'testimonio', circle: 'circulo' };
  const CATS = [['gratitud', 'Gratitud', 'bg-amber-50 text-amber-700'], ['familia', 'Familia', 'bg-sky-50 text-sky-700'], ['sanacion', 'Sanación', 'bg-rose-50 text-rose-700'], ['vocacion', 'Vocación', 'bg-violet-50 text-violet-700'], ['otros', 'Otro', 'bg-indigo-50 text-indigo-700']];
  const EMO = ['🙏', '✝️', '🕊️', '🌹', '✨', '❤️'];
  const FMT = { s: [800, 800], v: [720, 900], h: [540, 960] };

  function rosary(hue) {
    const cx = 100, cy = 92, R = 62;
    let b = '';
    for (let i = 0; i < 55; i++) {
      const a = (i / 55) * Math.PI * 2 - Math.PI / 2, big = i % 11 === 0;
      b += `<circle cx="${(cx + R * Math.cos(a)).toFixed(1)}" cy="${(cy + R * Math.sin(a)).toFixed(1)}" r="${big ? 4.6 : 2.8}" fill="${big ? hue : '#e8c872'}" opacity="${big ? 1 : .85}"/>`;
    }
    let p = `<line x1="${cx}" y1="${cy + R}" x2="${cx}" y2="${cy + R + 56}" stroke="#e8c872" stroke-opacity=".5"/>`;
    for (let j = 1; j <= 5; j++) p += `<circle cx="${cx}" cy="${cy + R + j * 9}" r="${j === 1 || j === 5 ? 3.6 : 2.4}" fill="#e8c872"/>`;
    const y = cy + R + 58;
    return `<svg viewBox="0 0 200 250" class="cp-glow w-52 h-52 mx-auto" style="--cp-h:${hue}" aria-hidden="true">${b}${p}<path d="M${cx} ${y} v20 M${cx - 8} ${y + 7} h16" stroke="${hue}" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;
  }

  let cur = null;
  const CP = window.CP = {
    open(kind) {
      kind = ALIAS[kind] || kind;
      const K = KINDS[kind]; if (!K) return;
      if (cur) cur(true);
      const st = { video: null, prog: 0, step: K.media === 'none' ? 'edit' : 'pick', img: null, url: '', z: 1, rot: 0, ox: 0, oy: 0, fmt: 'v', texto: '', titulo: '', cat: '', catTxt: '', name: '', time: '', city: '', busy: false, error: '', skip: false };
      const ov = document.createElement('div');
      ov.className = 'fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-end md:items-center justify-center md:p-6';
      ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', K.title);
      document.body.appendChild(ov);
      const fi = document.createElement('input'); fi.type = 'file'; fi.accept = kind === 'reel' ? 'video/*' : 'image/*'; fi.hidden = true; document.body.appendChild(fi);
      const prevOv = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';

      const fk = () => kind === 'historia' ? 'h' : st.fmt;
      const me = () => (window.Auth || {}).user || null;
      const nombre = () => { const u = me(); return u ? (u.nombre || (u.email || '').split('@')[0] || 'Tú') : 'Tú'; };
      const dirty = () => !!(st.img || st.video || st.texto || st.titulo || st.name || st.cat);

      function close(force) {
        if (!force && dirty() && !confirm('¿Descartar lo que escribiste?')) return;
        if (st.url) URL.revokeObjectURL(st.url);
        if (st.video) URL.revokeObjectURL(st.video.url);
        document.removeEventListener('keydown', onKey);
        document.documentElement.style.overflow = prevOv;
        ov.remove(); fi.remove(); cur = null;
      }
      cur = close;
      const onKey = e => { if (e.key === 'Escape') close(); else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && st.step === 'edit') send(); };
      document.addEventListener('keydown', onKey);

      // ── imagen: encuadre, zoom y giro ──
      function drawTo(cx, W, H) {
        const iw = st.img.naturalWidth, ih = st.img.naturalHeight, rw = st.rot % 2 ? ih : iw, rh = st.rot % 2 ? iw : ih;
        const s = Math.max(W / rw, H / rh) * st.z, mx = Math.max(0, (rw * s - W) / 2), my = Math.max(0, (rh * s - H) / 2);
        st.ox = Math.min(mx, Math.max(-mx, st.ox)); st.oy = Math.min(my, Math.max(-my, st.oy));
        cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
        cx.save(); cx.translate(W / 2 + st.ox, H / 2 + st.oy); cx.rotate(st.rot * Math.PI / 2); cx.scale(s, s);
        cx.drawImage(st.img, -iw / 2, -ih / 2); cx.restore();
      }
      function exportJpeg() {
        const [W, H] = FMT[fk()], c = document.createElement('canvas'); c.width = W; c.height = H;
        drawTo(c.getContext('2d'), W, H);
        let q = .86, d = c.toDataURL('image/jpeg', q);
        while (d.length > K.jpg && q > .4) { q -= .08; d = c.toDataURL('image/jpeg', q); }
        return d;
      }
      function mountCanvas() {
        const cv = ov.querySelector('#cp-cv'), box = ov.querySelector('#cp-box'); if (!cv || !st.img) return;
        const [W, H] = FMT[fk()]; cv.width = W; cv.height = H;
        const s = Math.min(box.clientWidth / W, box.clientHeight / H);
        cv.style.width = Math.floor(W * s) + 'px'; cv.style.height = Math.floor(H * s) + 'px';
        const redraw = () => drawTo(cv.getContext('2d'), W, H);
        redraw(); cv._redraw = redraw;
        let drag = null;
        cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; };
        cv.onpointermove = e => { if (!drag) return; const k = W / cv.getBoundingClientRect().width; st.ox = drag.ox + (e.clientX - drag.x) * k; st.oy = drag.oy + (e.clientY - drag.y) * k; redraw(); };
        cv.onpointerup = cv.onpointercancel = () => { drag = null; cv.style.cursor = 'grab'; };
      }
      function loadFile(f) {
        if (!f || !f.type.startsWith('image/')) { st.error = 'Elige un archivo de imagen.'; return render(); }
        if (f.size > 25e6) { st.error = 'La imagen pesa demasiado (máximo 25 MB).'; return render(); }
        const url = URL.createObjectURL(f), im = new Image();
        im.onload = () => { if (st.url) URL.revokeObjectURL(st.url); Object.assign(st, { url, img: im, step: 'edit', z: 1, rot: 0, ox: 0, oy: 0, error: '' }); render(); };
        im.onerror = () => { URL.revokeObjectURL(url); st.error = 'No pudimos abrir esa imagen.'; render(); };
        im.src = url;
      }
      function loadVideo(f) {
        if (!f || !f.type.startsWith('video/')) { st.error = 'Elige un archivo de video.'; return render(); }
        if (f.size > 100e6) { st.error = 'El video pesa más de 100 MB.'; return render(); }
        const url = URL.createObjectURL(f), v = document.createElement('video'); v.preload = 'metadata';
        let hecho = false;
        const fin = dur => {
          if (hecho) return; hecho = true;
          if (dur > 90) { URL.revokeObjectURL(url); st.error = 'El video dura más de 90 segundos.'; return render(); }
          if (st.video) URL.revokeObjectURL(st.video.url);
          Object.assign(st, { video: { file: f, url, dur }, step: 'edit', error: '' }); render();
        };
        v.onloadedmetadata = () => fin(v.duration || 0);
        v.onerror = () => { if (hecho) return; hecho = true; URL.revokeObjectURL(url); st.error = 'No pudimos abrir ese video.'; render(); };
        setTimeout(() => fin(0), 4000);
        v.src = url;
      }
      const cargar = f => kind === 'reel' ? loadVideo(f) : loadFile(f);
      function subirVideo(file, cfg) {
        return new Promise(res => {
          const fd = new FormData(); fd.append('file', file); fd.append('upload_preset', cfg.uploadPreset); fd.append('folder', 'comunion/reels');
          const x = new XMLHttpRequest();
          x.open('POST', 'https://api.cloudinary.com/v1_1/' + encodeURIComponent(cfg.cloudName) + '/video/upload');
          x.upload.onprogress = e => {
            if (!e.lengthComputable) return;
            st.prog = Math.round(e.loaded / e.total * 100);
            const b = ov.querySelector('#cp-up'), t = ov.querySelector('#cp-upt');
            if (b) b.style.width = st.prog + '%'; if (t) t.textContent = 'Subiendo… ' + st.prog + '%';
          };
          x.onerror = () => res({ error: 'No se pudo subir el video. Revisa tu conexión.' });
          x.onload = () => {
            try {
              const j = JSON.parse(x.responseText);
              if (x.status >= 200 && x.status < 300 && j.secure_url) {
                const base = j.secure_url;
                res({
                  video: base.replace('/upload/', '/upload/q_auto,vc_h264,w_720,c_limit/').replace(/\.[A-Za-z0-9]+$/, '.mp4'),
                  poster: base.replace('/upload/', '/upload/so_0,w_720,c_limit,q_auto/').replace(/\.[A-Za-z0-9]+$/, '.jpg')
                });
              } else res({ error: (j.error && j.error.message) || 'El servicio de videos rechazó el archivo.' });
            } catch (e) { res({ error: 'Respuesta inesperada al subir el video.' }); }
          };
          x.send(fd);
        });
      }
      fi.onchange = () => cargar(fi.files && fi.files[0]);
      const pickFile = cam => { if (cam) fi.setAttribute('capture', 'environment'); else fi.removeAttribute('capture'); fi.value = ''; fi.click(); };

      // ── piezas de diseño ──
      const pillInfo = () => {
        if (!st.cat) return null;
        if (st.cat === 'otros') {
          const t = st.catTxt.trim();
          if (t && window.PF && PF.catStyle) { const r = PF.catStyle('otros', t); return [r[0], r[1]]; }
          return [t || 'Otro', CATS[4][2]];
        }
        const c = CATS.find(x => x[0] === st.cat); return [c[1], c[2]];
      };
      const pillHtml = () => { const p = pillInfo(); return p ? `<span class="inline-block text-xs px-2 py-0.5 rounded-full ${p[1]}">${esc(p[0])}</span>` : '<span class="inline-block text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">Tipo de intención</span>'; };
      const avatar = () => { const u = me(); return (window.PF && PF.avatar && u) ? PF.avatar(u.uid, nombre(), 'w-11 h-11') : `<div class="w-11 h-11 rounded-full bg-secondary flex items-center justify-center font-display text-lg text-primary">${esc(nombre()[0].toUpperCase())}</div>`; };
      const authorRow = () => { const u = me(), un = u && window.PF && (PF.users[u.uid] || {}).username; return `<div class="flex items-center gap-3">${avatar()}<div class="min-w-0"><p class="text-sm font-semibold truncate">${esc(nombre())}</p><p class="text-xs text-muted-foreground truncate">${un ? '@' + esc(un) : 'Comunidad Comunión'}</p></div></div>`; };
      const field = (id, label, ph, val, max) => `<label class="block"><span class="text-xs text-muted-foreground">${label}</span><input id="${id}" maxlength="${max}" value="${esc(val)}" placeholder="${esc(ph)}" autocomplete="off" class="mt-1 w-full h-11 rounded-xl border bg-transparent px-3 text-sm outline-none focus:border-[color:var(--cp-h)]"></label>`;
      const textArea = (rows, ph) => `<div><textarea id="cp-t" rows="${rows}" maxlength="${K.max}" placeholder="${esc(ph)}" class="w-full rounded-2xl border bg-transparent p-4 text-[15px] leading-relaxed outline-none resize-none focus:border-[color:var(--cp-h)]">${esc(st.texto)}</textarea>
        <div class="flex items-center justify-between mt-1"><div class="flex gap-1">${EMO.map(e => `<button type="button" data-c="emo" data-e="${e}" class="w-8 h-8 rounded-full hover:bg-secondary text-base" aria-label="Insertar ${e}">${e}</button>`).join('')}</div><span class="text-xs text-muted-foreground"><span id="cp-n">${st.texto.length}</span>/${K.max}</span></div></div>`;
      const noteRow = () => `<p class="flex items-center gap-2 text-xs text-muted-foreground" style="color:inherit"><span style="color:${K.hue}">${ic(K.ni, 'w-4 h-4')}</span><span class="text-muted-foreground">${K.note}</span></p>`;
      const err = () => `<p id="cp-e" class="text-xs text-red-500 min-h-[1rem]">${esc(st.error)}</p>`;

      const pickBody = () => `<div data-drop class="cp-dropz h-full flex flex-col items-center justify-center text-center px-6 py-10" style="--cp-h:${K.hue}">
        <div class="w-28 h-28 rounded-full flex items-center justify-center mb-5" style="background:radial-gradient(circle,${K.hue}33 0%,transparent 70%)"><span class="cp-glow w-16 h-16 rounded-full border flex items-center justify-center" style="border-color:${K.hue};color:${K.hue}">${ic(K.icon, 'w-7 h-7')}</span></div>
        <h3 class="font-display text-2xl">${K.pickT}</h3>
        <p class="text-sm text-muted-foreground mt-2 max-w-xs">${K.pickS}</p>
        <div class="flex flex-wrap gap-2 justify-center mt-6">
          <button data-c="gallery" class="rounded-full bg-primary text-primary-foreground px-6 py-2.5 text-sm font-semibold">Elegir de la galería</button>
          <button data-c="camera" class="md:hidden rounded-full border px-6 py-2.5 text-sm font-medium">Tomar foto</button>
          ${K.media === 'opt' ? '<button data-c="textonly" class="rounded-full border px-6 py-2.5 text-sm font-medium">Continuar sin foto</button>' : ''}
          ${kind === 'post' ? '<button data-c="reel" class="rounded-full border px-6 py-2.5 text-sm font-medium">Subir un reel (video)</button>' : ''}
        </div>${kind === 'reel' && !((window.COMUNION_CFG || {}).cloudName) ? '<p class="text-xs mt-5 max-w-xs" style="color:#fbbf24">Falta conectar el almacenamiento de videos (Cloudinary). Revisa assets/config.js.</p>' : ''}${err()}</div>`;

      const reelLeft = () => `<div class="md:w-[56%] md:h-full flex flex-col items-center justify-center gap-3 p-4" style="background:radial-gradient(circle at 50% 0%,${K.hue}1f,transparent 65%)">
          <video src="${st.video.url}" controls playsinline class="max-h-[46vh] md:max-h-[72%] max-w-full rounded-2xl shadow-2xl bg-black"></video>
          <p class="text-xs text-muted-foreground">${st.video.dur ? Math.round(st.video.dur) + ' s · ' : ''}<button data-c="gallery" class="underline">Cambiar video</button></p></div>`;
      const mediaLeft = () => kind === 'reel' ? reelLeft() : st.img ? `<div class="md:w-[56%] md:h-full flex flex-col items-center gap-3 p-4" style="background:radial-gradient(circle at 50% 0%,${K.hue}1f,transparent 65%)">
          <div id="cp-box" class="w-full h-[42vh] md:h-auto md:flex-1 md:min-h-0 flex items-center justify-center"><canvas id="cp-cv" class="rounded-2xl touch-none shadow-2xl" style="cursor:grab"></canvas></div>
          <div class="flex items-center gap-3 w-full max-w-sm"><input id="cp-z" type="range" min="1" max="3" step="0.01" value="${st.z}" aria-label="Zoom" class="flex-1" style="accent-color:${K.hue}"><button data-c="rot" aria-label="Girar" class="w-9 h-9 rounded-full border flex items-center justify-center">${ic('rotate-cw', 'w-4 h-4')}</button><button data-c="gallery" class="text-xs underline">Cambiar foto</button></div>
          ${K.fmt ? `<div class="flex rounded-full border p-0.5 text-xs">${[['v', 'Vertical'], ['s', 'Cuadrada']].map(([f, l]) => `<button data-c="fmt" data-f="${f}" class="px-4 py-1.5 rounded-full ${st.fmt === f ? 'bg-primary text-primary-foreground' : ''}">${l}</button>`).join('')}</div>` : ''}
        </div>`
        : `<div class="md:w-[56%] md:h-full flex flex-col items-center justify-center text-center gap-3 p-8" style="background:radial-gradient(circle at 50% 30%,${K.hue}1f,transparent 65%)"><span class="cp-glow w-16 h-16 rounded-full border flex items-center justify-center" style="--cp-h:${K.hue};border-color:${K.hue};color:${K.hue}">${ic('image-plus', 'w-7 h-7')}</span><p class="text-sm text-muted-foreground max-w-[14rem]">Tu testimonio se publicará solo con texto.</p><button data-c="gallery" class="rounded-full border px-5 py-2 text-sm font-medium">Añadir una foto</button></div>`;

      const prayerLeft = () => `<div class="md:w-[46%] md:h-full flex items-center justify-center p-6" style="background:radial-gradient(circle at 50% 25%,${K.hue}26,transparent 70%)">
        <div class="w-full max-w-xs bg-card border rounded-2xl p-4 shadow-2xl">
          <div class="flex items-center gap-3">${avatar()}<div class="min-w-0"><p class="text-sm font-semibold truncate">${esc(nombre())}</p><div id="cp-pill" class="mt-0.5">${pillHtml()}</div></div></div>
          <p id="cp-pt" class="text-[15px] leading-relaxed mt-4 whitespace-pre-wrap ${st.texto ? '' : 'text-muted-foreground italic'}">${esc(st.texto) || 'Así se verá tu intención en el muro…'}</p>
          <div class="flex items-center justify-between mt-4 pt-3 border-t"><span class="text-xs text-muted-foreground"><span class="font-display text-lg gold-text">0</span> personas orando</span><span class="text-xs rounded-full border px-3 py-1.5" style="color:${K.hue};border-color:${K.hue}66">Unirme en oración</span></div>
        </div></div>`;
      const rosaryLeft = () => `<div class="md:w-[46%] md:h-full flex flex-col items-center justify-center p-6 text-center" style="background:radial-gradient(circle at 50% 35%,${K.hue}26,transparent 70%)">${rosary(K.hue)}<p id="cp-pn" class="font-display text-2xl mt-2 max-w-[16rem] truncate">${esc(st.name) || 'Tu rosario'}</p><p class="text-xs text-muted-foreground mt-1">Cinco misterios · una sola intención</p></div>`;

      const rightPanel = () => {
        let inner = '';
        if (kind === 'intencion') inner = `${authorRow()}
          <div><p class="text-xs text-muted-foreground mb-2">Tipo de intención</p><div class="flex flex-wrap gap-2">${CATS.map(([k, l, c]) => `<button type="button" data-c="cat" data-cat="${k}" aria-pressed="${st.cat === k}" class="text-sm px-3.5 py-1.5 rounded-full ${c} ${st.cat === k ? 'font-semibold' : 'opacity-70'}" ${st.cat === k ? 'style="box-shadow:0 0 0 2px currentColor,0 0 16px currentColor"' : ''}>${l}</button>`).join('')}</div></div>
          ${st.cat === 'otros' ? field('cp-ct', 'Escribe el tipo de intención', 'Por ejemplo: Trabajo, Paz, Estudios…', st.catTxt, 30) : ''}
          ${textArea(6, K.ph)}${noteRow()}${err()}`;
        else if (kind === 'circulo') inner = `${authorRow()}
          ${field('cp-nm', 'Nombre del círculo', 'Rosario de las 6 p. m.', st.name, 60)}
          <div class="grid grid-cols-2 gap-3">${field('cp-tm', 'Hora', '6:00 p. m.', st.time, 20)}${field('cp-cy', 'Ciudad', 'Cali', st.city, 40)}</div>
          ${textArea(4, K.ph)}${noteRow()}${err()}`;
        else inner = `${authorRow()}
          ${kind === 'testimonio' ? `${field('cp-ti', 'Título', 'Mi testimonio', st.titulo, 80)}<span class="inline-block text-xs px-2 py-0.5 rounded-full bg-teal-50 text-teal-700" style="box-shadow:0 0 9px rgba(45,212,191,.55)">Testimonio</span>` : ''}
          ${textArea(kind === 'historia' ? 4 : 6, K.ph)}${noteRow()}
          ${kind === 'reel' && st.busy ? `<div><div class="h-1.5 rounded-full bg-secondary overflow-hidden"><div id="cp-up" class="h-full" style="width:${st.prog}%;background:${K.hue}"></div></div><p id="cp-upt" class="text-xs text-muted-foreground mt-1">Subiendo… ${st.prog}%</p></div>` : ''}${err()}`;
        return `<div class="md:w-[${kind === 'intencion' || kind === 'circulo' ? '54' : '44'}%] md:h-full md:overflow-y-auto border-t md:border-t-0 md:border-l p-5 space-y-4" style="--cp-h:${K.hue}">${inner}</div>`;
      };

      function render() {
        const edit = st.step === 'edit', back = edit && K.media !== 'none';
        const left = !edit ? '' : K.media !== 'none' ? mediaLeft() : kind === 'intencion' ? prayerLeft() : rosaryLeft();
        ov.innerHTML = `<div class="cp-card relative w-full md:max-w-4xl h-[100dvh] md:h-[min(90vh,700px)] bg-card md:rounded-3xl border overflow-hidden flex flex-col">
          <div style="height:2px;background:linear-gradient(90deg,transparent,${K.hue},transparent)"></div>
          <header class="flex items-center justify-between px-3 shrink-0" style="height:calc(3.5rem + env(safe-area-inset-top,0px));padding-top:env(safe-area-inset-top,0px)">
            <button data-c="${back ? 'back' : 'close'}" aria-label="${back ? 'Volver' : 'Cerrar'}" class="w-10 h-10 rounded-full flex items-center justify-center hover:bg-secondary">${ic(back ? 'chevron-left' : 'x', 'w-5 h-5')}</button>
            <div class="text-center"><h2 class="font-display text-xl leading-none">${K.title}</h2><p class="text-[10px] tracking-[.25em] uppercase mt-1" style="color:${K.hue}">Comunión</p></div>
            ${edit ? `<button data-c="send" ${st.busy ? 'disabled' : ''} class="rounded-full bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold disabled:opacity-60">${st.busy ? 'Enviando…' : K.cta}</button>` : '<span class="w-10"></span>'}
          </header>
          <div class="flex-1 min-h-0 border-t ${edit ? 'overflow-y-auto md:overflow-hidden md:flex' : ''}">${edit ? left + rightPanel() : pickBody()}</div></div>`;
        if (window.lucide) lucide.createIcons();
        mountCanvas();
      }

      async function send() {
        if (st.busy) return;
        const t = st.texto.trim();
        let msg = '';
        if ((kind === 'post' || kind === 'historia') && !st.img) msg = 'Elige una foto primero.';
        else if (kind === 'reel' && !st.video) msg = 'Elige un video primero.';
        else if (kind === 'testimonio' && !t) msg = 'Cuéntanos tu testimonio.';
        else if (kind === 'intencion' && !st.cat) msg = 'Elige el tipo de intención.';
        else if (kind === 'intencion' && st.cat === 'otros' && !st.catTxt.trim()) msg = 'Escribe el tipo de intención.';
        else if (kind === 'intencion' && !t) msg = 'Escribe tu intención.';
        else if (kind === 'circulo' && !st.name.trim()) msg = 'Ponle un nombre al círculo.';
        if (msg) { st.error = msg; const e = ov.querySelector('#cp-e'); if (e) e.textContent = msg; return; }
        st.error = ''; st.busy = true; render();
        let r = { ok: true };
        try {
          if (kind === 'post') r = await PF.add('post', t, exportJpeg());
          else if (kind === 'historia') r = await PF.add('historia', t, exportJpeg());
          else if (kind === 'testimonio') r = await PF.add('post', t, st.img ? exportJpeg() : '', { sub: 'testimonio', titulo: st.titulo.trim() || 'Mi testimonio' });
          else if (kind === 'reel') {
            const cfg = window.COMUNION_CFG || {};
            if (!cfg.cloudName || !cfg.uploadPreset) r = { error: 'Falta conectar el almacenamiento de videos (assets/config.js).' };
            else { const up = await subirVideo(st.video.file, cfg); r = up.error ? up : await PF.add('post', t, '', { sub: 'reel', video: up.video, poster: up.poster }); }
          }
          else if (kind === 'intencion') r = await PF.add('intencion', t, '', { cat: st.cat, catTxt: st.catTxt.trim() });
          else dispatchEvent(new CustomEvent('pf-circle', { detail: { name: st.name.trim(), desc: t, time: st.time.trim(), city: st.city.trim() } }));
        } catch (e) { r = { error: 'No se pudo enviar. Inténtalo de nuevo.' }; }
        st.busy = false;
        if (r && r.error) { st.error = r.error; render(); return; }
        close(true); say(K.ok);
      }

      // ── eventos ──
      ov.addEventListener('click', e => {
        if (e.target === ov) return close();
        const b = e.target.closest('[data-c]'); if (!b) return;
        const c = b.dataset.c;
        if (c === 'close') close();
        else if (c === 'send') send();
        else if (c === 'gallery') pickFile(false);
        else if (c === 'camera') pickFile(true);
        else if (c === 'textonly') { st.skip = true; st.step = 'edit'; st.error = ''; render(); }
        else if (c === 'reel') { close(true); CP.open('reel'); }
        else if (c === 'back') { st.step = 'pick'; st.img = null; st.video = null; st.skip = false; st.error = ''; render(); }
        else if (c === 'rot') { st.rot = (st.rot + 1) % 4; st.ox = st.oy = 0; render(); }
        else if (c === 'fmt') { st.fmt = b.dataset.f; st.ox = st.oy = 0; render(); }
        else if (c === 'cat') { st.cat = b.dataset.cat; render(); }
        else if (c === 'emo') {
          if (st.texto.length + b.dataset.e.length > K.max) return;
          st.texto += b.dataset.e; const ta = ov.querySelector('#cp-t');
          if (ta) { ta.value = st.texto; ta.focus(); } const n = ov.querySelector('#cp-n'); if (n) n.textContent = st.texto.length;
          const pt = ov.querySelector('#cp-pt'); if (pt) pt.textContent = st.texto;
        }
      });
      ov.addEventListener('input', e => {
        const t = e.target, id = t.id;
        if (id === 'cp-t') {
          st.texto = t.value; const n = ov.querySelector('#cp-n'); if (n) n.textContent = t.value.length;
          const pt = ov.querySelector('#cp-pt');
          if (pt) { pt.textContent = t.value || 'Así se verá tu intención en el muro…'; pt.classList.toggle('italic', !t.value); pt.classList.toggle('text-muted-foreground', !t.value); }
        } else if (id === 'cp-ti') st.titulo = t.value;
        else if (id === 'cp-ct') { st.catTxt = t.value; const p = ov.querySelector('#cp-pill'); if (p) p.innerHTML = pillHtml(); }
        else if (id === 'cp-nm') { st.name = t.value; const p = ov.querySelector('#cp-pn'); if (p) p.textContent = t.value || 'Tu rosario'; }
        else if (id === 'cp-tm') st.time = t.value;
        else if (id === 'cp-cy') st.city = t.value;
        else if (id === 'cp-z') { st.z = +t.value; const cv = ov.querySelector('#cp-cv'); if (cv && cv._redraw) cv._redraw(); }
      });
      ov.addEventListener('dragover', e => { if (st.step !== 'pick') return; e.preventDefault(); const z = e.target.closest('[data-drop]'); if (z) z.classList.add('cp-dropon'); });
      ov.addEventListener('dragleave', e => { const z = e.target.closest('[data-drop]'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('cp-dropon'); });
      ov.addEventListener('drop', e => { if (st.step !== 'pick') return; e.preventDefault(); const z = ov.querySelector('[data-drop]'); if (z) z.classList.remove('cp-dropon'); cargar(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]); });

      render();
      const first = ov.querySelector('#cp-t, #cp-nm'); if (first && st.step === 'edit') first.focus();
    }
  };
})();
