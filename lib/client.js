/**
 * dsh-archive-sessions — client half.
 *
 * Hand-written bundle in the exact wire format the DSH web shell expects: a
 * CJS factory handed to window.__ModuleLoader__.load({ id, factory }), with
 * platform modules (react) resolved through the injected require.
 *
 * Registers an "归档会话" page in the settings section (slot
 * `settings.section`). The session list and archive state come from the
 * shell's own live snapshots via the standard `useSessions` / `useWorkspaces`
 * props — the same data the sidebar shows — so the list is always populated
 * and updates live after an archive/restore. Actions call the host HTTP
 * routes (archive-do / archive-restore / archive-preview).
 */
window.__ModuleLoader__.load({
  id: 'dsh-archive-sessions',
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    var React = require('react');
    var inject = ['slots'];

    function ArchivePanel(props) {
      var byId = (props.useSessions && props.useSessions(function (s) { return s.byId })) || {};
      var ids = (props.useSessions && props.useSessions(function (s) { return s.ids })) || [];
      var archivedArr = (props.useWorkspaces && props.useWorkspaces(function (s) { return s ? s.archivedSessionIds : [] })) || [];

      var state = React.useState('archived');
      var tab = state[0];
      var setTab = state[1];
      var pvState = React.useState(null);
      var preview = pvState[0];
      var setPreview = pvState[1];
      var busyState = React.useState(false);
      var busy = busyState[0];
      var setBusy = busyState[1];
      var errState = React.useState(null);
      var error = errState[0];
      var setError = errState[1];

      var archivedSet = {};
      var i;
      var arr = Array.isArray(archivedArr) ? archivedArr : [];
      for (i = 0; i < arr.length; i++) archivedSet[arr[i]] = true;

      var sessions = [];
      var idList = Array.isArray(ids) ? ids : [];
      for (i = 0; i < idList.length; i++) {
        var s = byId[idList[i]];
        if (!s) continue;
        sessions.push({
          id: String(s.id),
          title: s.title || s.displayTitle || null,
          cwd: s.cwd || null,
          archived: !!archivedSet[s.id]
        });
      }

      var archived = sessions.filter(function (x) { return x.archived; });
      var list = tab === 'archived' ? archived : sessions;

      function onAction(fn) {
        setBusy(true);
        Promise.resolve().then(fn).catch(function (e) {
          setError(String((e && e.message) || e));
        }).then(function () { setBusy(false); });
      }

      function openPreview(id) {
        onAction(function () {
          return fetch('/archive-preview?sessionId=' + encodeURIComponent(id))
            .then(function (r) { return r.json().catch(function () { return {}; }); })
            .then(function (p) { setPreview(p); });
        });
      }
      function restore(id) {
        onAction(function () {
          return fetch('/archive-restore', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId: id })
          }).then(function (r) { return r.json().catch(function () { return {}; }); })
            .then(function (r) { if (r && r.ok === false) setError(r.error || 'restore failed'); });
        });
      }
      function archiveIt(id) {
        onAction(function () {
          return fetch('/archive-do', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId: id })
          }).then(function (r) { return r.json().catch(function () { return {}; }); })
            .then(function (r) { if (r && r.ok === false) setError(r.error || 'archive failed'); });
        });
      }

      var tabs = React.createElement('div', { style: { display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' } }, [
        React.createElement('button', { className: 'dsharc-btn', onClick: function () { setTab('archived'); }, disabled: busy }, '已归档 (' + archived.length + ')'),
        React.createElement('button', { className: 'dsharc-btn', onClick: function () { setTab('all'); }, disabled: busy }, '全部 (' + sessions.length + ')')
      ]);

      var errNode = error ? React.createElement('div', { style: { color: '#e5484d', fontSize: 12, marginBottom: 8 } }, error) : null;

      var previewMsgs = (preview && Array.isArray(preview.messages)) ? preview.messages : [];
      var previewNode = preview ? React.createElement('div', { style: { border: '1px solid rgba(128,128,128,.35)', borderRadius: 8, padding: 10, marginBottom: 10 } }, [
        React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 } }, [
          React.createElement('div', { className: 'dsharc-title' }, preview.id || ''),
          React.createElement('button', { className: 'dsharc-btn', onClick: function () { setPreview(null); } }, '关闭')
        ]),
        preview.error
          ? React.createElement('div', { style: { color: '#e5484d' } }, String(preview.error))
          : (previewMsgs.length === 0
              ? React.createElement('div', { className: 'dsharc-hint' }, '（没有可显示的文字内容）')
              : previewMsgs.slice(0, 5).map(function (t, idx) {
                  return React.createElement('div', { key: idx, style: { whiteSpace: 'pre-wrap', marginBottom: 6 } }, t);
                }))
      ]) : null;

      var body;
      if (list.length === 0) {
        body = React.createElement('div', { className: 'dsharc-hint' }, tab === 'archived' ? '（没有已归档会话）' : '（没有会话）');
      } else {
        body = React.createElement('div', null, list.map(function (it) {
          var actions = [];
          actions.push(React.createElement('button', { key: 'v', className: 'dsharc-btn', onClick: function () { openPreview(it.id); }, disabled: busy }, '查看'));
          if (tab === 'archived') {
            actions.push(React.createElement('button', { key: 'r', className: 'dsharc-btn', onClick: function () { restore(it.id); }, disabled: busy }, '恢复'));
          } else if (it.archived) {
            actions.push(React.createElement('span', { key: 'a', className: 'dsharc-hint' }, '已归档'));
          } else {
            actions.push(React.createElement('button', { key: 'a', className: 'dsharc-btn', onClick: function () { archiveIt(it.id); }, disabled: busy }, '归档'));
          }
          return React.createElement('div', { key: it.id, className: 'dsharc-row' }, [
            React.createElement('div', { className: 'dsharc-grow' }, [
              React.createElement('div', { className: 'dsharc-title' }, it.title || '(无标题)'),
              React.createElement('div', { className: 'dsharc-meta' }, (it.cwd || '(无工作区)') + ' · ' + it.id)
            ])
          ].concat(actions));
        }));
      }

      return React.createElement('div', { className: 'dsharc' }, [tabs, errNode, previewNode, body]);
    }

    function apply(ctx) {
      ctx.effect(function () {
        if (typeof document === 'undefined') return function () {};
        var existing = document.querySelector('style[data-dsh-archive-css]');
        if (existing !== null) return function () {};
        var tag = document.createElement('style');
        tag.setAttribute('data-dsh-archive-css', '1');
        tag.textContent = [
          '.dsharc{font-family:inherit}',
          '.dsharc-row{display:flex;align-items:center;gap:8px;padding:6px 2px;border-bottom:1px solid rgba(128,128,128,.18)}',
          '.dsharc-title{font-weight:600}',
          '.dsharc-meta{color:rgba(128,128,128,.85);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
          '.dsharc-grow{flex:1;min-width:0}',
          '.dsharc-btn{cursor:pointer;border:1px solid rgba(128,128,128,.4);border-radius:6px;padding:2px 10px;background:transparent;color:inherit}',
          '.dsharc-btn:disabled{opacity:.5;cursor:default}',
          '.dsharc-hint{color:rgba(128,128,128,.85);font-size:12px}'
        ].join('\n');
        document.head.appendChild(tag);
        return function () { tag.remove(); };
      }, 'dsh-archive-sessions: stylesheet');

      ctx.effect(function () {
        var disposeSlot = ctx.slots.inject('settings.section', function () {
          return ctx.slots.register({
            name: 'settings.section',
            id: 'archive-sessions',
            order: 5,
            label: function () { return '归档会话'; }
          }, function (props) { return React.createElement(ArchivePanel, props); });
        });
        return function () { disposeSlot(); };
      }, 'dsh-archive-sessions: settings panel');
    }

    module.exports = { apply: apply, inject: inject };
    return module.exports;
  }
});
