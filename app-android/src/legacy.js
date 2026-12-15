'use strict';
// Polyfills for old Android System WebViews (Android 8 and earlier without updates).
// Each one only fills in what is missing: on recent devices this file does nothing.
(function () {
  var w = window;
  if (typeof globalThis === 'undefined') w.globalThis = w;
  var def = function (o, k, v) { if (!(k in o)) Object.defineProperty(o, k, { value: v, writable: true, configurable: true }); };
  def(Promise.prototype, 'finally', function (fn) {
    var P = this.constructor || Promise;
    return this.then(function (v) { return P.resolve(fn()).then(function () { return v; }); },
      function (e) { return P.resolve(fn()).then(function () { throw e; }); });
  });
  def(Object, 'fromEntries', function (it) { var o = {}; Array.from(it).forEach(function (p) { o[p[0]] = p[1]; }); return o; });
  def(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  def(Array.prototype, 'flat', function (d) {
    d = d === undefined ? 1 : d;
    return this.reduce(function (a, x) { return a.concat(Array.isArray(x) && d > 0 ? x.flat(d - 1) : [x]); }, []);
  });
  def(Array.prototype, 'flatMap', function (fn, t) { return this.map(fn, t).flat(1); });
  def(Array.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; });
  def(String.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; });
  def(String.prototype, 'replaceAll', function (a, b) {
    if (a instanceof RegExp) return this.replace(a, b);
    return this.split(a).join(typeof b === 'function' ? b(a) : b);
  });
  def(String.prototype, 'trimStart', String.prototype.trimLeft);
  def(String.prototype, 'trimEnd', String.prototype.trimRight);
  if (!w.queueMicrotask) w.queueMicrotask = function (f) { Promise.resolve().then(f); };
  var nodeProto = [w.Element && Element.prototype, w.Document && Document.prototype, w.DocumentFragment && DocumentFragment.prototype];
  nodeProto.forEach(function (p) {
    if (!p) return;
    def(p, 'replaceChildren', function () {
      while (this.lastChild) this.removeChild(this.lastChild);
      if (arguments.length) this.append.apply(this, arguments);
    });
  });
  if (w.Element) def(Element.prototype, 'toggleAttribute', function (n, force) {
    var on = force === undefined ? !this.hasAttribute(n) : !!force;
    if (on) this.setAttribute(n, ''); else this.removeAttribute(n);
    return on;
  });
  // AbortController: the signal only says whether abort() was called
  if (!w.AbortController) {
    var Sig = function () { this.aborted = false; this.onabort = null; this._l = []; };
    Sig.prototype.addEventListener = function (t, f) { if (t === 'abort') this._l.push(f); };
    Sig.prototype.removeEventListener = function (t, f) { this._l = this._l.filter(function (x) { return x !== f; }); };
    w.AbortController = function () { this.signal = new Sig(); };
    w.AbortController.prototype.abort = function () {
      var s = this.signal; if (s.aborted) return; s.aborted = true;
      var ev = { type: 'abort', target: s };
      if (s.onabort) s.onabort(ev);
      s._l.slice().forEach(function (f) { f(ev); });
    };
  }
  // ResizeObserver: on window resize and a few frames after observe()
  if (!w.ResizeObserver) {
    w.ResizeObserver = function (cb) { this.cb = cb; this.els = []; var self = this; this.fire = function () { if (self.els.length) cb(self.els.map(function (t) { return { target: t, contentRect: t.getBoundingClientRect() }; }), self); }; };
    w.ResizeObserver.prototype.observe = function (el) {
      if (this.els.indexOf(el) < 0) this.els.push(el);
      if (!this.on) { this.on = true; w.addEventListener('resize', this.fire); w.addEventListener('orientationchange', this.fire); }
      var f = this.fire; requestAnimationFrame(function () { f(); });
    };
    w.ResizeObserver.prototype.unobserve = function (el) { this.els = this.els.filter(function (x) { return x !== el; }); };
    w.ResizeObserver.prototype.disconnect = function () { this.els = []; w.removeEventListener('resize', this.fire); w.removeEventListener('orientationchange', this.fire); this.on = false; };
  }
})();
