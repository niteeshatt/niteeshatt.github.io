/* Minimal standalone runtime for the portfolio page.
   Renders the page template (holes, loops, conditionals, events, refs)
   and patches the live DOM in place on every state change. */
(function () {
  'use strict';

  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (patch, cb) {
    var p = typeof patch === 'function' ? patch(this.state, this.props) : patch;
    this.state = Object.assign({}, this.state, p);
    if (this.__schedule) this.__schedule(cb);
  };
  DCLogic.prototype.forceUpdate = function (cb) { if (this.__schedule) this.__schedule(cb); };
  window.DCLogic = DCLogic;

  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(scope, path) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    var parts = path.split('.');
    var v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function str(v) { return v == null ? '' : String(v); }
  function interp(text, scope) { return text.replace(HOLE, function (_, p) { return str(lookup(scope, p)); }); }

  var BOOL_ATTRS = { muted: 1, loop: 1, controls: 1, playsinline: 1, autoplay: 1, disabled: 1, checked: 1, hidden: 1 };

  function build(node, scope, out) {
    if (node.nodeType === 3) {
      out.push(document.createTextNode(node.nodeValue.indexOf('{{') === -1 ? node.nodeValue : interp(node.nodeValue, scope)));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.tagName.toLowerCase();

    if (tag === 'template' && node.hasAttribute('data-for')) {
      var m = WHOLE.exec(node.getAttribute('list') || '');
      var list = m ? lookup(scope, m[1]) : null;
      var as = node.getAttribute('as') || 'item';
      if (Array.isArray(list)) {
        list.forEach(function (item, i) {
          var s = Object.create(scope);
          s[as] = item;
          s.$index = i;
          buildChildren(node.content, s, out);
        });
      }
      return;
    }
    if (tag === 'template' && node.hasAttribute('data-if')) {
      var mi = WHOLE.exec(node.getAttribute('value') || '');
      if (mi && lookup(scope, mi[1])) buildChildren(node.content, scope, out);
      return;
    }

    var el = node.namespaceURI === 'http://www.w3.org/2000/svg'
      ? document.createElementNS(node.namespaceURI, node.localName)
      : document.createElement(tag);
    el.__h = null;
    el.__ref = null;
    for (var a = 0; a < node.attributes.length; a++) {
      var at = node.attributes[a];
      var name = at.name, val = at.value;
      if (name.indexOf('hint-') === 0) continue;
      var w = WHOLE.exec(val);
      if (name === 'ref') { if (w) el.__ref = lookup(scope, w[1]); continue; }
      if (name.length > 2 && name.slice(0, 2) === 'on' && w) {
        var fn = lookup(scope, w[1]);
        if (typeof fn === 'function') { (el.__h || (el.__h = {}))[name.slice(2)] = fn; }
        continue;
      }
      if (w && BOOL_ATTRS[name]) {
        if (lookup(scope, w[1])) el.setAttribute(name, '');
        continue;
      }
      var v = val.indexOf('{{') === -1 ? val : (w ? str(lookup(scope, w[1])) : interp(val, scope));
      if (node.namespaceURI === 'http://www.w3.org/2000/svg') el.setAttributeNS(at.namespaceURI, name, v);
      else el.setAttribute(name, v);
    }
    var kids = [];
    buildChildren(node.tagName === 'TEMPLATE' ? node.content : node, scope, kids);
    kids.forEach(function (k) { el.appendChild(k); });
    out.push(el);
  }
  function buildChildren(parent, scope, out) {
    for (var c = parent.firstChild; c; c = c.nextSibling) build(c, scope, out);
  }

  function callRefs(node, attach) {
    if (node.nodeType !== 1) return;
    if (node.__ref) node.__ref(attach ? node : null);
    for (var c = node.firstChild; c; c = c.nextSibling) callRefs(c, attach);
  }

  var KEEP_ON_CANVAS = { width: 1, height: 1 };

  function morph(oldN, newN) {
    if (oldN.nodeType !== newN.nodeType || oldN.nodeName !== newN.nodeName) {
      callRefs(oldN, false);
      oldN.parentNode.replaceChild(newN, oldN);
      callRefs(newN, true);
      return;
    }
    if (oldN.nodeType === 3) {
      if (oldN.nodeValue !== newN.nodeValue) oldN.nodeValue = newN.nodeValue;
      return;
    }
    if (oldN.nodeType !== 1) return;
    var isCanvas = oldN.nodeName === 'CANVAS';
    var i, at;
    for (i = oldN.attributes.length - 1; i >= 0; i--) {
      at = oldN.attributes[i];
      if (isCanvas && KEEP_ON_CANVAS[at.name]) continue;
      if (at.name === 'style' && isCanvas) continue;
      if (!newN.hasAttribute(at.name)) oldN.removeAttribute(at.name);
    }
    for (i = 0; i < newN.attributes.length; i++) {
      at = newN.attributes[i];
      if (isCanvas && at.name === 'style' && oldN.hasAttribute('style')) continue;
      if (oldN.getAttribute(at.name) !== at.value) oldN.setAttribute(at.name, at.value);
    }
    oldN.__h = newN.__h;
    if (oldN.__ref !== newN.__ref) {
      if (oldN.__ref) oldN.__ref(null);
      oldN.__ref = newN.__ref;
      if (oldN.__ref) oldN.__ref(oldN);
    }
    morphChildren(oldN, Array.prototype.slice.call(newN.childNodes));
  }
  function morphChildren(parent, newKids) {
    var oldKids = Array.prototype.slice.call(parent.childNodes);
    var n = Math.max(oldKids.length, newKids.length);
    for (var i = 0; i < n; i++) {
      var o = oldKids[i], nw = newKids[i];
      if (o && nw) morph(o, nw);
      else if (nw) { parent.appendChild(nw); callRefs(nw, true); }
      else if (o) { callRefs(o, false); parent.removeChild(o); }
    }
  }

  function delegate(root, type) {
    root.addEventListener(type, function (e) {
      var n = e.target;
      while (n && n !== root.parentNode) {
        if (n.__h && n.__h[type]) {
          n.__h[type].call(n, e);
          if (e.cancelBubble) return;
        }
        n = n.parentNode;
      }
    });
  }

  window.mountDC = function (opts) {
    var src = opts.template
      .replace(/<sc-for\b/g, '<template data-for').replace(/<\/sc-for>/g, '</template>')
      .replace(/<sc-if\b/g, '<template data-if').replace(/<\/sc-if>/g, '</template>');
    var tpl = document.createElement('template');
    tpl.innerHTML = src;
    var root = opts.root;
    var comp = new opts.Component(opts.props);
    if (!comp.props) comp.props = opts.props;
    var pending = false, cbs = [];
    function render() {
      pending = false;
      var vals = comp.renderVals();
      var out = [];
      buildChildren(tpl.content, vals, out);
      morphChildren(root, out);
      var list = cbs; cbs = [];
      list.forEach(function (cb) { try { cb(); } catch (e) { console.error(e); } });
    }
    comp.__schedule = function (cb) {
      if (cb) cbs.push(cb);
      if (!pending) { pending = true; Promise.resolve().then(render); }
    };
    ['click', 'input', 'change', 'keydown', 'pointerdown', 'pointermove', 'pointerup'].forEach(function (t) { delegate(root, t); });
    render();
    if (comp.componentDidMount) comp.componentDidMount();
    window.addEventListener('pagehide', function () { if (comp.componentWillUnmount) comp.componentWillUnmount(); });
    return comp;
  };
})();
