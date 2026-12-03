/* Omniamind — neural network background, scroll reveals and synapse hover glow.
   Neurons drift slowly; nearby neurons are linked by synapses; signals travel along
   synapses and make the receiving neuron fire, which can propagate further.
   Respects prefers-reduced-motion and pauses when the hero is off screen. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function isLight() { return document.documentElement.getAttribute('data-theme') === 'light'; }

  function hexToRgb(hex) {
    var h = hex.trim().replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  // Colour along a multi-stop palette, t in [0, 1]
  function paletteAt(stops, t) {
    if (stops.length === 1) return stops[0];
    var seg = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
    var local = t * (stops.length - 1) - seg;
    return mix(stops[seg], stops[seg + 1], local);
  }

  function rgba(c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a.toFixed(3) + ')';
  }

  function NeuralField(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    var colors = (canvas.dataset.colors || '#3b82f6,#8b5cf6,#f97316').split(',');
    this.palette = colors.map(hexToRgb);
    this.nodes = [];
    this.signals = [];
    this.pointer = { x: -9999, y: -9999, active: false };
    this.running = false;
    this.last = 0;
    this.spawnTimer = 0;
    this.resize();

    var self = this;
    var host = canvas.parentElement;
    window.addEventListener('resize', function () { self.resize(); });
    host.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      self.pointer.x = e.clientX - r.left;
      self.pointer.y = e.clientY - r.top;
      self.pointer.active = true;
    });
    host.addEventListener('pointerleave', function () { self.pointer.active = false; });
    host.addEventListener('pointerdown', function (e) {
      if (e.target.closest('a, button')) return;
      var r = canvas.getBoundingClientRect();
      var n = self.nearest(e.clientX - r.left, e.clientY - r.top);
      if (n) self.fire(n, 4);
    });

    if (reduceMotion) {
      this.draw(0);
      document.addEventListener('omniamind-theme', function () { self.draw(0); });
      return;
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { en.isIntersecting ? self.start() : self.stop(); });
      }).observe(host);
    } else {
      this.start();
    }
    document.addEventListener('visibilitychange', function () {
      document.hidden ? self.stop() : self.start();
    });
  }

  NeuralField.prototype.resize = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var rect = this.canvas.parentElement.getBoundingClientRect();
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = this.w + 'px';
    this.canvas.style.height = this.h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.linkDist = Math.max(110, Math.min(170, this.w / 9));

    var target = Math.round(Math.max(36, Math.min(130, (this.w * this.h) / 12000)));
    while (this.nodes.length < target) this.nodes.push(this.makeNode());
    this.nodes.length = target;
    this.signals = [];
    if (reduceMotion) this.draw(0);
  };

  NeuralField.prototype.makeNode = function () {
    var x = Math.random() * this.w;
    return {
      x: x,
      y: Math.random() * this.h,
      vx: (Math.random() - 0.5) * 0.12,
      vy: (Math.random() - 0.5) * 0.12,
      r: 1.2 + Math.random() * 1.8,
      energy: 0,
      cooldown: 0
    };
  };

  NeuralField.prototype.colorOf = function (n) {
    return paletteAt(this.palette, Math.max(0, Math.min(1, n.x / this.w)));
  };

  NeuralField.prototype.nearest = function (x, y) {
    var best = null, bd = Infinity;
    for (var i = 0; i < this.nodes.length; i++) {
      var n = this.nodes[i], d = (n.x - x) * (n.x - x) + (n.y - y) * (n.y - y);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  };

  NeuralField.prototype.neighbours = function (n) {
    var out = [], max = this.linkDist * this.linkDist;
    for (var i = 0; i < this.nodes.length; i++) {
      var m = this.nodes[i];
      if (m === n) continue;
      var d = (m.x - n.x) * (m.x - n.x) + (m.y - n.y) * (m.y - n.y);
      if (d < max) out.push(m);
    }
    return out;
  };

  // A neuron fires: it lights up and sends signals down some of its synapses
  NeuralField.prototype.fire = function (n, depth) {
    if (n.cooldown > 0) return;
    n.energy = 1;
    n.cooldown = 900;
    if (depth <= 0 || this.signals.length > 60) return;
    var nb = this.neighbours(n);
    nb.sort(function () { return Math.random() - 0.5; });
    var count = Math.min(nb.length, 1 + (Math.random() < 0.55 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0));
    for (var i = 0; i < count; i++) {
      this.signals.push({ from: n, to: nb[i], t: 0, speed: 0.0011 + Math.random() * 0.0009, depth: depth - 1 });
    }
  };

  NeuralField.prototype.start = function () {
    if (this.running || reduceMotion) return;
    this.running = true;
    this.last = performance.now();
    var self = this;
    requestAnimationFrame(function loop(now) {
      if (!self.running) return;
      self.step(Math.min(48, now - self.last));
      self.last = now;
      self.draw(now);
      requestAnimationFrame(loop);
    });
  };

  NeuralField.prototype.stop = function () { this.running = false; };

  NeuralField.prototype.step = function (dt) {
    var nodes = this.nodes, p = this.pointer;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      n.x += n.vx * dt * 0.25;
      n.y += n.vy * dt * 0.25;
      if (n.x < -20) n.x = this.w + 20; else if (n.x > this.w + 20) n.x = -20;
      if (n.y < -20) n.y = this.h + 20; else if (n.y > this.h + 20) n.y = -20;
      // Neurons lean gently towards the pointer
      if (p.active) {
        var dx = p.x - n.x, dy = p.y - n.y, d2 = dx * dx + dy * dy;
        if (d2 < 32000 && d2 > 400) {
          n.x += dx * 0.0009 * dt * 0.06;
          n.y += dy * 0.0009 * dt * 0.06;
        }
      }
      n.energy = Math.max(0, n.energy - dt * 0.0016);
      n.cooldown = Math.max(0, n.cooldown - dt);
    }

    for (var s = this.signals.length - 1; s >= 0; s--) {
      var sig = this.signals[s];
      sig.t += sig.speed * dt;
      if (sig.t >= 1) {
        this.signals.splice(s, 1);
        this.fire(sig.to, sig.depth);
      }
    }

    // Spontaneous activity, a little more when the pointer is over the hero
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      var src = p.active && Math.random() < 0.6 ? this.nearest(p.x, p.y) : nodes[(Math.random() * nodes.length) | 0];
      if (src) this.fire(src, 3 + ((Math.random() * 3) | 0));
      this.spawnTimer = 700 + Math.random() * 900;
    }
  };

  NeuralField.prototype.draw = function () {
    var ctx = this.ctx, nodes = this.nodes, max = this.linkDist, max2 = max * max, p = this.pointer;
    var light = isLight(), lineBoost = light ? 1.5 : 1;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.lineCap = 'round';

    // Synapses
    for (var i = 0; i < nodes.length; i++) {
      var a = nodes[i], ca = this.colorOf(a);
      for (var j = i + 1; j < nodes.length; j++) {
        var b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 > max2) continue;
        var t = 1 - Math.sqrt(d2) / max;
        var glow = Math.max(a.energy, b.energy);
        ctx.strokeStyle = rgba(ca, (0.05 + t * 0.16) * lineBoost + glow * t * 0.35);
        ctx.lineWidth = 0.6 + glow * t * 1.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      // Pointer acts as one more neuron
      if (p.active) {
        var px = a.x - p.x, py = a.y - p.y, pd = px * px + py * py;
        if (pd < 26000) {
          ctx.strokeStyle = rgba(ca, (1 - pd / 26000) * 0.35);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      }
    }

    // Signals travelling along synapses
    for (var s = 0; s < this.signals.length; s++) {
      var sig = this.signals[s];
      var x = sig.from.x + (sig.to.x - sig.from.x) * sig.t;
      var y = sig.from.y + (sig.to.y - sig.from.y) * sig.t;
      var tail = Math.max(0, sig.t - 0.18);
      var tx = sig.from.x + (sig.to.x - sig.from.x) * tail;
      var ty = sig.from.y + (sig.to.y - sig.from.y) * tail;
      var c = this.colorOf(sig.to);
      var g = ctx.createLinearGradient(tx, ty, x, y);
      g.addColorStop(0, rgba(c, 0));
      g.addColorStop(1, rgba(c, 0.95));
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = light ? rgba(c, 1) : 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(x, y, light ? 2 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Neurons
    for (var k = 0; k < nodes.length; k++) {
      var n = nodes[k], cn = this.colorOf(n);
      if (n.energy > 0.02) {
        var halo = n.r + 4 + (1 - n.energy) * 14;
        var rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, halo);
        rg.addColorStop(0, rgba(cn, 0.55 * n.energy));
        rg.addColorStop(1, rgba(cn, 0));
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(n.x, n.y, halo, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = n.energy > 0.3
        ? (light ? rgba(cn, 1) : 'rgba(255,255,255,' + (0.6 + n.energy * 0.4).toFixed(2) + ')')
        : rgba(cn, light ? 0.85 : 0.75);
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r + n.energy * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  function initFields() {
    var list = document.querySelectorAll('canvas.neural');
    for (var i = 0; i < list.length; i++) {
      if (list[i].getContext) new NeuralField(list[i]);
    }
  }

  // Elements fade and rise into view as the page scrolls
  function initReveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    var targets = document.querySelectorAll(
      '.section-head, .card, .product, .step, .stat, figure, .callout, .cta'
    );
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      var siblings = Array.prototype.indexOf.call(el.parentElement.children, el);
      el.style.setProperty('--delay', Math.min(siblings, 6) * 80 + 'ms');
      el.classList.add('reveal');
      io.observe(el);
    }
  }

  // Cards light up where the pointer is, like a synapse being activated
  function initGlow() {
    var cards = document.querySelectorAll('.card, .product, .step');
    for (var i = 0; i < cards.length; i++) {
      cards[i].addEventListener('pointermove', function (e) {
        var r = this.getBoundingClientRect();
        this.style.setProperty('--mx', e.clientX - r.left + 'px');
        this.style.setProperty('--my', e.clientY - r.top + 'px');
      });
    }
  }

  function initTopbar() {
    var bar = document.querySelector('.topbar');
    if (!bar) return;
    var onScroll = function () { bar.classList.toggle('scrolled', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Light / dark switch; the choice is remembered across pages and visits
  function initThemeToggle() {
    var buttons = document.querySelectorAll('.theme-toggle');
    var sync = function () {
      var light = isLight();
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].setAttribute('aria-pressed', light ? 'true' : 'false');
        buttons[i].setAttribute('title', light ? 'Mudar para o modo escuro' : 'Mudar para o modo claro');
        buttons[i].setAttribute('aria-label', light ? 'Mudar para o modo escuro' : 'Mudar para o modo claro');
      }
    };
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        var next = isLight() ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        // Choosing the same mode as the system clears the override, so the site follows the system again
        var systemLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
        try {
          if (next === (systemLight ? 'light' : 'dark')) localStorage.removeItem('omniamind-theme');
          else localStorage.setItem('omniamind-theme', next);
        } catch (e) {}
        sync();
        document.dispatchEvent(new Event('omniamind-theme'));
      });
    }
    sync();

    // With no manual choice saved, follow the visitor's system setting live
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
    if (mq) {
      var follow = function () {
        var saved = null;
        try { saved = localStorage.getItem('omniamind-theme'); } catch (e) {}
        if (saved === 'light' || saved === 'dark') return;
        document.documentElement.setAttribute('data-theme', mq.matches ? 'light' : 'dark');
        sync();
        document.dispatchEvent(new Event('omniamind-theme'));
      };
      if (mq.addEventListener) mq.addEventListener('change', follow);
      else if (mq.addListener) mq.addListener(follow);
    }
  }

  function init() {
    document.documentElement.classList.add('js');
    initThemeToggle();
    initFields();
    initReveal();
    initGlow();
    initTopbar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
