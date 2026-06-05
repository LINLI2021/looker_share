
looker.plugins.visualizations.add({
  id: "searchable_table_v1",
  label: "Searchable Table",

  options: {
    search_placeholder: {
      type: "string",
      label: "Search placeholder",
      default: "Search this table…",
      section: "Search"
    },
    font_size: {
      type: "number",
      label: "Font size (px)",
      default: 13,
      section: "Style"
    }
  },

  create: function (element) {
    element.innerHTML =
      '<style>' +
      '.stbl-root{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;height:100%;display:flex;flex-direction:column;color:#1f2933;font-size:13px;}' +
      '.stbl-bar{display:flex;align-items:center;gap:8px;padding:6px 8px;border-bottom:1px solid #e5e7eb;flex:0 0 auto;}' +
      '.stbl-bar input{flex:1 1 auto;padding:6px 10px;border:1px solid #d1d5db;border-radius:6px;font-size:13px;outline:none;}' +
      '.stbl-bar input:focus{border-color:#2563eb;box-shadow:0 0 0 2px #eff6ff;}' +
      '.stbl-count{flex:0 0 auto;font-size:11px;color:#6b7280;white-space:nowrap;}' +
      '.stbl-scroll{overflow:auto;flex:1 1 auto;position:relative;}' +
      'table.stbl{border-collapse:collapse;width:100%;}' +
      'table.stbl th,table.stbl td{border-bottom:1px solid #eef0f2;padding:6px 10px;text-align:left;white-space:nowrap;}' +
      'table.stbl thead th{position:sticky;top:0;background:#f9fafb;z-index:1;cursor:pointer;user-select:none;font-weight:600;}' +
      'table.stbl thead th .stbl-arrow{color:#9ca3af;font-size:10px;margin-left:4px;}' +
      'table.stbl tbody tr:hover td{background:#f3f7ff;}' +
      '.stbl-empty{padding:24px;text-align:center;color:#6b7280;}' +
      '</style>' +
      '<div class="stbl-root">' +
      '  <div class="stbl-bar"><input type="text" class="stbl-input"/><span class="stbl-count"></span></div>' +
      '  <div class="stbl-scroll">' +
      '    <table class="stbl"><thead></thead><tbody></tbody></table>' +
      '    <div class="stbl-empty" style="display:none;">No matching rows</div>' +
      '  </div>' +
      '</div>';

    this._els = {
      root: element.querySelector(".stbl-root"),
      input: element.querySelector(".stbl-input"),
      count: element.querySelector(".stbl-count"),
      thead: element.querySelector("thead"),
      tbody: element.querySelector("tbody"),
      empty: element.querySelector(".stbl-empty")
    };
    this._sort = { idx: null, dir: 1 };

    var self = this;
    this._els.input.addEventListener("input", function () { self._render(); });
  },

  _render: function () {
    if (!this._model || !this._fields) return;
    var fields = this._fields;
    var sort = this._sort;
    var els = this._els;
    var self = this;

    // Sort a shallow copy by the chosen column (numeric-aware), if any.
    var model = this._model.slice();
    if (sort.idx != null) {
      model.sort(function (a, b) {
        var av = a.values[sort.idx];
        var bv = b.values[sort.idx];
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        var c = (typeof av === "number" && typeof bv === "number")
          ? (av - bv)
          : String(av).localeCompare(String(bv));
        return c * sort.dir;
      });
    }

    // Header with sort indicator + click handlers.
    els.thead.innerHTML = "<tr>" + fields.map(function (f, idx) {
      var arrow = (sort.idx === idx) ? (sort.dir > 0 ? "▲" : "▼") : "";
      var label = f.label_short || f.label || f.name;
      return '<th data-idx="' + idx + '">' + label +
             ' <span class="stbl-arrow">' + arrow + '</span></th>';
    }).join("") + "</tr>";
    els.thead.querySelectorAll("th").forEach(function (th) {
      th.onclick = function () {
        var idx = parseInt(th.getAttribute("data-idx"), 10);
        self._sort = { idx: idx, dir: (self._sort.idx === idx) ? -self._sort.dir : 1 };
        self._render();
      };
    });

    // Filter rows by the search box (matches any column's text).
    var q = (els.input.value || "").toLowerCase().trim();
    var shown = 0;
    var body = "";
    for (var i = 0; i < model.length; i++) {
      if (!q || model[i].text.indexOf(q) !== -1) {
        body += model[i].tr;
        shown++;
      }
    }
    els.tbody.innerHTML = body;
    els.count.textContent = shown + " / " + model.length;
    els.empty.style.display = shown ? "none" : "block";
  },

  updateAsync: function (data, element, config, queryResponse, details, done) {
    var fields = (queryResponse.fields.dimensions || [])
      .concat(queryResponse.fields.measures || []);
    this._fields = fields;

    this._els.input.placeholder = (config && config.search_placeholder) || "Search this table…";
    if (config && config.font_size) {
      this._els.root.style.fontSize = config.font_size + "px";
    }

    function cellText(cell) {
      if (cell == null) return "";
      var v = (cell.rendered != null) ? cell.rendered : cell.value;
      return v == null ? "" : String(v);
    }

    // Pre-build each row's HTML (links/drills preserved) + a lowercase search blob.
    this._model = data.map(function (row) {
      var tds = "";
      var text = "";
      var values = [];
      for (var i = 0; i < fields.length; i++) {
        var cell = row[fields[i].name];
        tds += "<td>" + LookerCharts.Utils.htmlForCell(cell) + "</td>";
        text += cellText(cell).toLowerCase() + " ";
        values.push(cell ? cell.value : null);
      }
      return { tr: "<tr>" + tds + "</tr>", text: text, values: values };
    });

    this._render();
    done();
  }
});
