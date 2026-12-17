/**
 * Modern Zeitplan for Home Assistant (v1.0)
 * Design-System passend zu modern-temp-card, modern-mehrfach-dimm-schalter,
 * modern-mehrfach-schalter und modern-rollo-schalter.
 * - 4 input_datetime-Entitäten (nur Uhrzeit, time-only): 2 Gruppen (Werktag / Wochenende)
 * - Kompakte Pill-Stepper (− / HH:MM / +) zur sofortigen Schnelleinstellung
 * - Inline-24-h-Zeitwähler (Stunden / Minuten, ohne Sekunden)
 * - Ruft ausschließlich input_datetime.set_datetime (nur time) auf
 * - Keine eigenen Timer, kein setInterval, keine externen Abhängigkeiten
 */

const MZP_DEFAULT_ENTITIES = [
  { entity: 'input_datetime.zeitplan_werktag_auf', label: 'Mo–Fr auf', icon: 'mdi:weather-sunset-up' },
  { entity: 'input_datetime.zeitplan_werktag_zu', label: 'Mo–Fr zu', icon: 'mdi:weather-sunset-down' },
  { entity: 'input_datetime.zeitplan_we_auf', label: 'Sa–So auf', icon: 'mdi:weather-sunny' },
  { entity: 'input_datetime.zeitplan_we_zu', label: 'Sa–So zu', icon: 'mdi:weather-night' }
];

class ModernZeitplan extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = {};
    this._hass = null;
    this._editIndex = -1;
    this._structKey = '';
    this._uid = 'mzp-' + Math.random().toString(36).slice(2, 9);
  }

  static getStubConfig(hass) {
    let found = [];
    if (hass && hass.states) {
      found = Object.keys(hass.states)
        .filter((eid) => eid.startsWith('input_datetime.'))
        .slice(0, 4);
    }

    const entities = MZP_DEFAULT_ENTITIES.map((def, i) => ({
      entity: found[i] || def.entity,
      label: def.label,
      icon: def.icon
    }));

    return {
      title: 'Zeitplan',
      accent_color: '#f97316',
      step_minutes: 15,
      compact: true,
      entities
    };
  }

  static getConfigElement() {
    return document.createElement('modern-zeitplan-editor');
  }

  setConfig(config) {
    if (!config) {
      throw new Error('Ungültige Kartenkonfiguration.');
    }

    const rawEntities = Array.isArray(config.entities) ? config.entities : [];
    const entities = rawEntities
      .slice(0, 4)
      .map((item, idx) => {
        const def = MZP_DEFAULT_ENTITIES[idx] || { entity: '', label: `Zeit ${idx + 1}`, icon: 'mdi:clock-outline' };
        if (typeof item === 'string') {
          return { entity: item.trim(), label: def.label, icon: def.icon };
        }
        return {
          entity: String(item.entity || '').trim(),
          label: item.label !== undefined ? String(item.label) : def.label,
          icon: String(item.icon || def.icon).trim()
        };
      });

    if (entities.length === 0) {
      throw new Error('Bitte 4 input_datetime-Entitäten unter "entities" angeben.');
    }

    const stepNum = Number(config.step_minutes);
    const stepMinutes = [5, 10, 15, 30].includes(stepNum)
      ? stepNum
      : (Number.isFinite(stepNum) && stepNum >= 1 && stepNum <= 60 ? Math.round(stepNum) : 15);

    this._config = {
      title: config.title !== undefined ? String(config.title) : 'Zeitplan',
      accent_color: config.accent_color || '#f97316',
      step_minutes: stepMinutes,
      compact: config.compact !== false,
      entities
    };

    const nextStructKey = JSON.stringify({
      entities: this._config.entities,
      compact: this._config.compact,
      step_minutes: this._config.step_minutes
    });

    if (nextStructKey !== this._structKey) {
      this._structKey = nextStructKey;
      this._editIndex = -1;
      this._renderSkeleton();
    }

    this._applyAccent();
    this._updateState();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config.entities || !this._structKey) return;
    if (this._editIndex === -1) {
      this._updateState();
    }
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return {
      columns: 'full',
      min_columns: 6
    };
  }

  _esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  _hexToRgb(hex) {
    const clean = String(hex || '#f97316').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return { r: 249, g: 115, b: 22 };
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  _rgbCss(rgb, alpha = 1) {
    return alpha >= 1
      ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`
      : `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
  }

  _applyAccent() {
    const rgb = this._hexToRgb(this._config.accent_color);
    this.style.setProperty('--mzp-accent', this._rgbCss(rgb));
    this.style.setProperty('--mzp-accent-soft', this._rgbCss(rgb, 0.14));
    this.style.setProperty('--mzp-accent-border', this._rgbCss(rgb, 0.42));
  }

  _pad(num) {
    return String(num).padStart(2, '0');
  }

  _readTime(entityId) {
    const stateObj = this._hass?.states?.[entityId];
    if (!stateObj || stateObj.state === 'unavailable' || stateObj.state === 'unknown') {
      return { valid: false, hour: 0, minute: 0, text: '–' };
    }

    const attrs = stateObj.attributes || {};
    let hour = null;
    let minute = null;

    if (typeof attrs.hour === 'number' && typeof attrs.minute === 'number') {
      hour = attrs.hour;
      minute = attrs.minute;
    } else if (typeof attrs.timestamp === 'number' && Number.isFinite(attrs.timestamp)) {
      const totalSec = ((Math.round(attrs.timestamp) % 86400) + 86400) % 86400;
      hour = Math.floor(totalSec / 3600);
      minute = Math.floor((totalSec % 3600) / 60);
    } else if (typeof stateObj.state === 'string' && /^\d{1,2}:\d{2}/.test(stateObj.state)) {
      const parts = stateObj.state.split(':');
      hour = Number(parts[0]);
      minute = Number(parts[1]);
    }

    if (hour === null || minute === null || !Number.isFinite(hour) || !Number.isFinite(minute)) {
      return { valid: false, hour: 0, minute: 0, text: '–' };
    }

    const h = Math.max(0, Math.min(23, Math.floor(hour)));
    const m = Math.max(0, Math.min(59, Math.floor(minute)));
    return { valid: true, hour: h, minute: m, text: `${this._pad(h)}:${this._pad(m)}` };
  }

  _writeTime(entityId, hour, minute) {
    if (!this._hass || !entityId) return;
    const h = ((hour % 24) + 24) % 24;
    const m = ((minute % 60) + 60) % 60;
    const timeStr = `${this._pad(h)}:${this._pad(m)}:00`;
    this._hass.callService('input_datetime', 'set_datetime', {
      entity_id: entityId,
      time: timeStr
    });
  }

  _shiftTime(idx, deltaMin) {
    const item = this._config.entities[idx];
    if (!item) return;
    const current = this._readTime(item.entity);
    if (!current.valid) return;
    const totalMin = ((current.hour * 60 + current.minute + deltaMin) % 1440 + 1440) % 1440;
    this._writeTime(item.entity, Math.floor(totalMin / 60), totalMin % 60);
  }

  _buildRowHtml(item, idx) {
    const u = this._uid;
    return `
      <div class="zp-row" id="${u}-row-${idx}" data-idx="${idx}">
        <div class="zp-label-wrap">
          <ha-icon class="zp-icon" icon="${this._esc(item.icon || 'mdi:clock-outline')}"></ha-icon>
          <span class="zp-label" id="${u}-label-${idx}">${this._esc(item.label)}</span>
        </div>

        <div class="zp-control" id="${u}-ctrl-${idx}">
          <div class="zp-stepper" id="${u}-stepper-${idx}">
            <button class="zp-step-btn" data-step="-1" data-idx="${idx}" title="−${this._config.step_minutes} Min">−</button>
            <button class="zp-time-btn" id="${u}-time-${idx}" data-idx="${idx}" title="Uhrzeit bearbeiten">–</button>
            <button class="zp-step-btn" data-step="1" data-idx="${idx}" title="+${this._config.step_minutes} Min">+</button>
          </div>
          <div class="zp-picker" id="${u}-picker-${idx}" style="display:none;"></div>
        </div>
      </div>
    `;
  }

  _renderSkeleton() {
    const u = this._uid;
    const firstGroup = this._config.entities.slice(0, 2);
    const secondGroup = this._config.entities.slice(2, 4);

    const group1Html = firstGroup.map((item, i) => this._buildRowHtml(item, i)).join('');
    const group2Html = secondGroup.map((item, i) => this._buildRowHtml(item, i + 2)).join('');

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          --mzp-bg: var(--ha-card-background, var(--card-background-color, #18191c));
          --mzp-surface: var(--secondary-background-color, rgba(255, 255, 255, 0.04));
          --mzp-surface-hover: rgba(127, 127, 127, 0.14);
          --mzp-border: var(--divider-color, rgba(255, 255, 255, 0.09));
          --mzp-text: var(--primary-text-color, #f3f4f6);
          --mzp-muted: var(--secondary-text-color, #9ca3af);
          --mzp-radius: 20px;
          --mzp-accent: #f97316;
          --mzp-accent-soft: rgba(249, 115, 22, 0.14);
          --mzp-accent-border: rgba(249, 115, 22, 0.42);
        }

        ha-card {
          background: var(--mzp-bg);
          color: var(--mzp-text);
          border-radius: var(--mzp-radius);
          border: 1px solid var(--mzp-border);
          padding: ${this._config.compact ? '10px 14px 12px 14px' : '12px 16px 14px 16px'};
          box-sizing: border-box;
          font-family: var(--paper-font-body1_-_font-family, system-ui, -apple-system, sans-serif);
          position: relative;
          overflow: hidden;
        }

        .ambient-glow {
          position: absolute;
          top: -48px;
          left: -38px;
          width: 190px;
          height: 120px;
          border-radius: 50%;
          background: var(--mzp-accent);
          opacity: 0.10;
          filter: blur(42px);
          pointer-events: none;
        }

        .header {
          position: relative;
          height: ${this._config.compact ? '34px' : '38px'};
          display: flex;
          align-items: center;
          gap: 9px;
          border-bottom: 1px solid var(--mzp-border);
          padding-bottom: 6px;
          margin-bottom: 7px;
          box-sizing: border-box;
        }

        .header::after {
          content: '';
          position: absolute;
          left: 0;
          bottom: -1px;
          width: 56px;
          height: 2px;
          border-radius: 2px;
          background: var(--mzp-accent);
        }

        .header-icon {
          width: 24px;
          height: 24px;
          border-radius: 7px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: var(--mzp-accent-soft);
          border: 1px solid var(--mzp-accent-border);
          color: var(--mzp-accent);
          flex-shrink: 0;
          --mdc-icon-size: 15px;
        }

        .header-title {
          font-size: 0.96rem;
          font-weight: 700;
          letter-spacing: -0.01em;
          color: var(--mzp-text);
          flex: 1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .step-badge {
          font-size: 0.68rem;
          font-weight: 600;
          color: var(--mzp-muted);
          padding: 2px 7px;
          border-radius: 999px;
          background: var(--mzp-surface);
          border: 1px solid var(--mzp-border);
          font-variant-numeric: tabular-nums;
        }

        .groups {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: ${this._config.compact ? '5px' : '7px'};
        }

        .zp-group {
          display: flex;
          flex-direction: column;
          gap: ${this._config.compact ? '3px' : '4px'};
        }

        .zp-group + .zp-group {
          padding-top: ${this._config.compact ? '5px' : '7px'};
          border-top: 1px dashed var(--mzp-border);
        }

        .zp-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          min-height: ${this._config.compact ? '29px' : '33px'};
        }

        .zp-row.unavailable {
          opacity: 0.5;
        }

        .zp-label-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
          flex: 1;
        }

        .zp-icon {
          color: var(--mzp-accent);
          flex-shrink: 0;
          --mdc-icon-size: 17px;
        }

        .zp-row.unavailable .zp-icon {
          color: var(--mzp-muted);
        }

        .zp-label {
          font-size: 0.86rem;
          font-weight: 500;
          color: var(--mzp-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .zp-control {
          display: flex;
          align-items: center;
          flex-shrink: 0;
        }

        .zp-stepper {
          display: inline-flex;
          align-items: center;
          background: var(--mzp-surface);
          border: 1px solid var(--mzp-border);
          border-radius: 999px;
          padding: 1px;
          gap: 1px;
        }

        .zp-step-btn {
          appearance: none;
          border: none;
          background: transparent;
          color: var(--mzp-muted);
          width: 24px;
          height: 24px;
          border-radius: 50%;
          font-size: 0.92rem;
          font-weight: 700;
          line-height: 1;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: background 0.15s ease, color 0.15s ease;
        }

        .zp-step-btn:hover {
          background: var(--mzp-accent-soft);
          color: var(--mzp-accent);
        }

        .zp-row.unavailable .zp-step-btn {
          pointer-events: none;
        }

        .zp-time-btn {
          appearance: none;
          border: none;
          background: transparent;
          color: var(--mzp-text);
          font-size: 0.88rem;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          padding: 0 7px;
          height: 24px;
          min-width: 50px;
          border-radius: 999px;
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease;
        }

        .zp-time-btn:hover {
          background: var(--mzp-surface-hover);
          color: var(--mzp-accent);
        }

        .zp-row.unavailable .zp-time-btn {
          color: var(--mzp-muted);
          pointer-events: none;
        }

        .zp-picker {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          background: var(--mzp-surface);
          border: 1px solid var(--mzp-accent-border);
          border-radius: 999px;
          padding: 1px 4px;
        }

        .zp-sel {
          appearance: none;
          border: none;
          background: transparent;
          color: var(--mzp-text);
          font-size: 0.82rem;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          padding: 2px 3px;
          cursor: pointer;
          outline: none;
        }

        .zp-sel option {
          background: #1f2024;
          color: #f3f4f6;
        }

        .zp-colon {
          font-size: 0.82rem;
          font-weight: 700;
          color: var(--mzp-muted);
        }

        .zp-act-btn {
          appearance: none;
          border: none;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          font-size: 0.72rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .zp-act-ok {
          background: var(--mzp-accent);
          color: #ffffff;
        }

        .zp-act-cancel {
          background: rgba(127, 127, 127, 0.22);
          color: var(--mzp-text);
        }
      </style>

      <ha-card>
        <div class="ambient-glow"></div>

        <div class="header">
          <div class="header-icon">
            <ha-icon icon="mdi:clock-outline"></ha-icon>
          </div>
          <span class="header-title" id="${u}-title">${this._esc(this._config.title)}</span>
          <span class="step-badge">±${this._config.step_minutes} m</span>
        </div>

        <div class="groups">
          <div class="zp-group">${group1Html}</div>
          ${secondGroup.length > 0 ? `<div class="zp-group">${group2Html}</div>` : ''}
        </div>
      </ha-card>
    `;

    this._bindEvents();
  }

  _bindEvents() {
    this.shadowRoot.querySelectorAll('.zp-step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-idx'));
        const dir = Number(btn.getAttribute('data-step'));
        this._shiftTime(idx, dir * this._config.step_minutes);
      });
    });

    this.shadowRoot.querySelectorAll('.zp-time-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-idx'));
        this._openPicker(idx);
      });
    });
  }

  _openPicker(idx) {
    const item = this._config.entities[idx];
    if (!item) return;
    const info = this._readTime(item.entity);
    if (!info.valid) return;

    this._closePicker();
    this._editIndex = idx;

    const u = this._uid;
    const stepper = this.shadowRoot.getElementById(`${u}-stepper-${idx}`);
    const picker = this.shadowRoot.getElementById(`${u}-picker-${idx}`);
    if (!stepper || !picker) return;

    const hoursOptions = Array.from({ length: 24 }, (_, h) =>
      `<option value="${h}" ${h === info.hour ? 'selected' : ''}>${this._pad(h)}</option>`
    ).join('');

    const minsOptions = Array.from({ length: 60 }, (_, m) =>
      `<option value="${m}" ${m === info.minute ? 'selected' : ''}>${this._pad(m)}</option>`
    ).join('');

    picker.innerHTML = `
      <select class="zp-sel" id="${u}-h-${idx}">${hoursOptions}</select>
      <span class="zp-colon">:</span>
      <select class="zp-sel" id="${u}-m-${idx}">${minsOptions}</select>
      <button class="zp-act-btn zp-act-ok" id="${u}-ok-${idx}" title="Speichern">✓</button>
      <button class="zp-act-btn zp-act-cancel" id="${u}-cancel-${idx}" title="Abbrechen">×</button>
    `;

    stepper.style.display = 'none';
    picker.style.display = 'inline-flex';

    picker.querySelector(`#${u}-ok-${idx}`).addEventListener('click', () => {
      const h = Number(picker.querySelector(`#${u}-h-${idx}`).value);
      const m = Number(picker.querySelector(`#${u}-m-${idx}`).value);
      this._writeTime(item.entity, h, m);
      this._closePicker();
      this._updateState();
    });

    picker.querySelector(`#${u}-cancel-${idx}`).addEventListener('click', () => {
      this._closePicker();
    });
  }

  _closePicker() {
    if (this._editIndex === -1) return;
    const u = this._uid;
    const stepper = this.shadowRoot.getElementById(`${u}-stepper-${this._editIndex}`);
    const picker = this.shadowRoot.getElementById(`${u}-picker-${this._editIndex}`);
    if (stepper) stepper.style.display = 'inline-flex';
    if (picker) {
      picker.style.display = 'none';
      picker.innerHTML = '';
    }
    this._editIndex = -1;
  }

  _updateState() {
    const u = this._uid;
    const titleEl = this.shadowRoot.getElementById(`${u}-title`);
    if (titleEl) titleEl.textContent = this._config.title;

    this._config.entities.forEach((item, idx) => {
      const row = this.shadowRoot.getElementById(`${u}-row-${idx}`);
      const timeBtn = this.shadowRoot.getElementById(`${u}-time-${idx}`);
      if (!row || !timeBtn) return;

      const info = this._readTime(item.entity);
      row.classList.toggle('unavailable', !info.valid);
      timeBtn.textContent = info.text;
    });
  }
}

class ModernZeitplanEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = { entities: [] };
    this._hass = null;
  }

  setConfig(config) {
    const raw = Array.isArray(config.entities) ? config.entities : [];
    const entities = MZP_DEFAULT_ENTITIES.map((def, idx) => {
      const item = raw[idx];
      if (!item) return { ...def };
      if (typeof item === 'string') return { entity: item, label: def.label, icon: def.icon };
      return {
        entity: item.entity || '',
        label: item.label !== undefined ? item.label : def.label,
        icon: item.icon || def.icon
      };
    });

    this._config = {
      title: 'Zeitplan',
      accent_color: '#f97316',
      step_minutes: 15,
      compact: true,
      ...config,
      entities
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const dl = this.shadowRoot?.getElementById('mzp-dt-list');
    if (dl && dl.children.length === 0) this._populateDatalist(dl);
  }

  _populateDatalist(dl) {
    if (!this._hass?.states) return;
    const ids = Object.keys(this._hass.states).filter((eid) => eid.startsWith('input_datetime.'));
    dl.innerHTML = ids
      .map((eid) => `<option value="${eid}">${this._hass.states[eid].attributes?.friendly_name || eid}</option>`)
      .join('');
  }

  _emitChange() {
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: this._config },
        bubbles: true,
        composed: true
      })
    );
  }

  _esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  _render() {
    this.shadowRoot.innerHTML = `
      <style>
        .editor { display: flex; flex-direction: column; gap: 11px; padding: 8px 0; font-family: inherit; }
        .row { display: flex; flex-direction: column; gap: 4px; }
        .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .row-inline { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        label { font-size: 0.84rem; font-weight: 600; color: var(--primary-text-color); }
        input[type="text"], select {
          padding: 7px 9px; border-radius: 8px; border: 1px solid var(--divider-color, #444);
          background: var(--card-background-color, #1c1c1e); color: var(--primary-text-color, #fff);
          font-size: 0.86rem; width: 100%; box-sizing: border-box;
        }
        .ent-row { display: grid; grid-template-columns: 1.25fr 0.8fr 0.85fr; gap: 6px; margin-bottom: 6px; }
      </style>

      <datalist id="mzp-dt-list"></datalist>

      <div class="editor">
        <div class="row-2">
          <div class="row">
            <label>Titel</label>
            <input type="text" id="ed-title" value="${this._esc(this._config.title)}" />
          </div>
          <div class="row">
            <label>Schrittweite (Minuten)</label>
            <select id="ed-step">
              <option value="5" ${Number(this._config.step_minutes) === 5 ? 'selected' : ''}>5 Minuten</option>
              <option value="15" ${Number(this._config.step_minutes) === 15 ? 'selected' : ''}>15 Minuten</option>
              <option value="30" ${Number(this._config.step_minutes) === 30 ? 'selected' : ''}>30 Minuten</option>
            </select>
          </div>
        </div>

        <div class="row-2">
          <div class="row-inline">
            <label>Akzentfarbe</label>
            <input type="color" id="ed-accent" value="${this._esc(this._config.accent_color)}" />
          </div>
          <div class="row-inline">
            <label>Kompakt</label>
            <input type="checkbox" id="ed-compact" ${this._config.compact !== false ? 'checked' : ''} />
          </div>
        </div>

        <div class="row">
          <label>4 Zeitplan-Entitäten (Mo–Fr / Sa–So)</label>
          ${this._config.entities
            .map(
              (item, i) => `
            <div class="ent-row">
              <input type="text" list="mzp-dt-list" data-ent-id="${i}" value="${this._esc(item.entity)}" placeholder="input_datetime..." />
              <input type="text" data-ent-label="${i}" value="${this._esc(item.label)}" placeholder="Label" />
              <input type="text" data-ent-icon="${i}" value="${this._esc(item.icon)}" placeholder="mdi:..." />
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `;

    this._populateDatalist(this.shadowRoot.getElementById('mzp-dt-list'));

    this.shadowRoot.getElementById('ed-title').addEventListener('input', (e) => {
      this._config = { ...this._config, title: e.target.value };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-step').addEventListener('change', (e) => {
      this._config = { ...this._config, step_minutes: Number(e.target.value) };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-accent').addEventListener('input', (e) => {
      this._config = { ...this._config, accent_color: e.target.value };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-compact').addEventListener('change', (e) => {
      this._config = { ...this._config, compact: e.target.checked };
      this._emitChange();
    });

    this.shadowRoot.querySelectorAll('[data-ent-id]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const idx = Number(e.target.getAttribute('data-ent-id'));
        const next = this._config.entities.map((it, i) => (i === idx ? { ...it, entity: e.target.value.trim() } : it));
        this._config = { ...this._config, entities: next };
        this._emitChange();
      });
    });
    this.shadowRoot.querySelectorAll('[data-ent-label]').forEach((el) => {
      el.addEventListener('input', (e) => {
        const idx = Number(e.target.getAttribute('data-ent-label'));
        const next = this._config.entities.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it));
        this._config = { ...this._config, entities: next };
        this._emitChange();
      });
    });
    this.shadowRoot.querySelectorAll('[data-ent-icon]').forEach((el) => {
      el.addEventListener('input', (e) => {
        const idx = Number(e.target.getAttribute('data-ent-icon'));
        const next = this._config.entities.map((it, i) => (i === idx ? { ...it, icon: e.target.value.trim() } : it));
        this._config = { ...this._config, entities: next };
        this._emitChange();
      });
    });
  }
}

if (!customElements.get('modern-zeitplan')) {
  customElements.define('modern-zeitplan', ModernZeitplan);
}
if (!customElements.get('modern-zeitplan-editor')) {
  customElements.define('modern-zeitplan-editor', ModernZeitplanEditor);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'modern-zeitplan')) {
  window.customCards.push({
    type: 'modern-zeitplan',
    name: 'Modern Zeitplan',
    description: 'Kompakte Zeitplan-Karte für 4 input_datetime-Entitäten mit Pill-Steppern (−/+) und Inline-24h-Zeitwähler.',
    preview: true
  });
}