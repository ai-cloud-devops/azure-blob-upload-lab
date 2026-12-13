const accountInput = document.getElementById('accountName');
const keyInput = document.getElementById('accessKey');
const connectBtn = document.getElementById('connectBtn');
const toggleKeyBtn = document.getElementById('toggleKeyBtn');
const clearBtn = document.getElementById('clearBtn');
const connectStatus = document.getElementById('connectStatus');

const navBlobBtn = document.getElementById('navBlobBtn');
const navTableBtn = document.getElementById('navTableBtn');
const blobPanel = document.getElementById('blobPanel');
const tablePanel = document.getElementById('tablePanel');

const containerSelect = document.getElementById('containerSelect');
const refreshBlobBtn = document.getElementById('refreshBlobBtn');
const fileInput = document.getElementById('fileInput');
const uploadBtn = document.getElementById('uploadBtn');
const uploadStatus = document.getElementById('uploadStatus');

const tableSelect = document.getElementById('tableSelect');
const refreshTableBtn = document.getElementById('refreshTableBtn');
const tabFormBtn = document.getElementById('tabFormBtn');
const tabBulkBtn = document.getElementById('tabBulkBtn');
const tableFormTab = document.getElementById('tableFormTab');
const tableBulkTab = document.getElementById('tableBulkTab');

const pkInput = document.getElementById('pkInput');
const rkInput = document.getElementById('rkInput');
const formModeSelect = document.getElementById('formModeSelect');
const addPropBtn = document.getElementById('addPropBtn');
const propRows = document.getElementById('propRows');
const upsertEntityBtn = document.getElementById('upsertEntityBtn');
const tableFormStatus = document.getElementById('tableFormStatus');

const fmtJsonBtn = document.getElementById('fmtJsonBtn');
const fmtCsvBtn = document.getElementById('fmtCsvBtn');
const loadSampleBtn = document.getElementById('loadSampleBtn');
const bulkModeSelect = document.getElementById('bulkModeSelect');
const bulkFileInput = document.getElementById('bulkFileInput');
const bulkTextarea = document.getElementById('bulkTextarea');
const bulkUpsertBtn = document.getElementById('bulkUpsertBtn');
const tableBulkStatus = document.getElementById('tableBulkStatus');

const MAX_BLOB_BYTES = 1 * 1024 * 1024;
const MAX_TABLE_PAYLOAD_BYTES = 256 * 1024;
const MAX_TABLE_ROWS = 50;
const INVALID_KEY_CHARS_REGEX = /[\/\\#?]/;
const RESERVED_PROP_NAMES = new Set([
  'partitionKey',
  'PartitionKey',
  'rowKey',
  'RowKey',
  'odata.etag',
  'etag',
  'timestamp',
  'Timestamp'
]);

const SAMPLES = {
  json: JSON.stringify(
    [
      {
        PartitionKey: 'lab01',
        RowKey: 'student-001',
        Name: 'Asha Rao',
        Score: 95,
        Passed: true
      },
      {
        PartitionKey: 'lab01',
        RowKey: 'student-002',
        Name: 'Liam Chen',
        Score: 88,
        Passed: true
      }
    ],
    null,
    2
  ),
  csv: [
    'PartitionKey,RowKey,Name,Score,Passed',
    'lab01,student-001,"Asha Rao",95,true',
    'lab01,student-002,"Liam Chen, Jr.",88,true'
  ].join('\n')
};

const state = {
  activeService: 'blob',
  activeTableTab: 'form',
  bulkFormat: 'json',
  isConnected: false,
  credentials: { accountName: '', accessKey: '' },
  loaded: { blob: false, table: false }
};

function setStatus(el, type, msg) {
  el.className = `status ${type}`;
  el.textContent = msg;
}

function clearStatus(el) {
  el.className = 'status';
  el.textContent = '';
}

function setSelectPlaceholder(selectEl, text) {
  const opt = document.createElement('option');
  opt.value = '';
  opt.textContent = text;
  selectEl.replaceChildren(opt);
}

function setBlobEnabled(hasContainers) {
  blobPanel.classList.toggle('inactive', !state.isConnected);
  refreshBlobBtn.disabled = !state.isConnected;
  containerSelect.disabled = !hasContainers;
  fileInput.disabled = !hasContainers;
  uploadBtn.disabled = !hasContainers;
}

function setTableEnabled(hasTables) {
  tablePanel.classList.toggle('inactive', !state.isConnected);
  refreshTableBtn.disabled = !state.isConnected;
  tableSelect.disabled = !hasTables;

  const formControls = [pkInput, rkInput, formModeSelect, addPropBtn, upsertEntityBtn];
  formControls.forEach((el) => {
    el.disabled = !hasTables;
  });
  propRows.querySelectorAll('input, select, button').forEach((el) => {
    el.disabled = !hasTables;
  });

  const bulkControls = [fmtJsonBtn, fmtCsvBtn, loadSampleBtn, bulkModeSelect, bulkFileInput, bulkTextarea, bulkUpsertBtn];
  bulkControls.forEach((el) => {
    el.disabled = !hasTables;
  });
}

function createPropRow() {
  const row = document.createElement('div');
  row.className = 'prop-row';

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.placeholder = 'Property Name';
  nameInput.className = 'prop-name';

  const typeSelect = document.createElement('select');
  typeSelect.className = 'prop-type';
  ['String', 'Number', 'Boolean'].forEach((typeName) => {
    const opt = document.createElement('option');
    opt.value = typeName;
    opt.textContent = typeName;
    typeSelect.appendChild(opt);
  });

  const valueInput = document.createElement('input');
  valueInput.type = 'text';
  valueInput.placeholder = 'Value';
  valueInput.className = 'prop-value';

  typeSelect.addEventListener('change', () => {
    if (typeSelect.value === 'Boolean') {
      valueInput.placeholder = 'true or false';
    } else if (typeSelect.value === 'Number') {
      valueInput.placeholder = 'e.g., 42 or 3.14';
    } else {
      valueInput.placeholder = 'Value';
    }
  });

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'secondary btn-sm';
  removeBtn.textContent = 'Remove';
  removeBtn.addEventListener('click', () => {
    row.remove();
  });

  const disabled = tableSelect.disabled;
  nameInput.disabled = disabled;
  typeSelect.disabled = disabled;
  valueInput.disabled = disabled;
  removeBtn.disabled = disabled;

  row.appendChild(nameInput);
  row.appendChild(typeSelect);
  row.appendChild(valueInput);
  row.appendChild(removeBtn);
  return row;
}

function resetPropRows() {
  propRows.replaceChildren(createPropRow());
}

function resetWorkspaces() {
  state.isConnected = false;
  state.loaded.blob = false;
  state.loaded.table = false;

  setSelectPlaceholder(containerSelect, '-- Connect first --');
  fileInput.value = '';
  clearStatus(uploadStatus);
  setBlobEnabled(false);

  setSelectPlaceholder(tableSelect, '-- Connect first --');
  pkInput.value = '';
  rkInput.value = '';
  formModeSelect.value = 'Merge';
  resetPropRows();
  clearStatus(tableFormStatus);

  bulkFileInput.value = '';
  bulkTextarea.value = '';
  bulkModeSelect.value = 'Merge';
  clearStatus(tableBulkStatus);
  setTableEnabled(false);
}

function clearAll() {
  accountInput.value = '';
  keyInput.value = '';
  keyInput.type = 'password';
  toggleKeyBtn.textContent = 'Show Key';
  state.credentials = { accountName: '', accessKey: '' };
  clearStatus(connectStatus);
  resetWorkspaces();
}

function setActiveService(service) {
  state.activeService = service;
  const isBlob = service === 'blob';

  navBlobBtn.classList.toggle('active', isBlob);
  navTableBtn.classList.toggle('active', !isBlob);
  blobPanel.classList.toggle('hidden', !isBlob);
  tablePanel.classList.toggle('hidden', isBlob);

  if (state.isConnected && !state.loaded[service]) {
    loadResources(service);
  }
}

function setActiveTableTab(tab) {
  state.activeTableTab = tab;
  const isForm = tab === 'form';
  tabFormBtn.classList.toggle('active', isForm);
  tabFormBtn.setAttribute('aria-selected', String(isForm));
  tabBulkBtn.classList.toggle('active', !isForm);
  tabBulkBtn.setAttribute('aria-selected', String(!isForm));
  tableFormTab.classList.toggle('hidden', !isForm);
  tableBulkTab.classList.toggle('hidden', isForm);
}

function setBulkFormat(format) {
  state.bulkFormat = format;
  const isJson = format === 'json';
  fmtJsonBtn.classList.toggle('active', isJson);
  fmtCsvBtn.classList.toggle('active', !isJson);
  bulkTextarea.placeholder = isJson
    ? 'Paste JSON array of entity objects with PartitionKey and RowKey...'
    : 'Paste CSV with PartitionKey,RowKey headers and rows...';
}

function populateSelect(selectEl, items, emptyLabel) {
  if (items.length === 0) {
    setSelectPlaceholder(selectEl, emptyLabel);
    return;
  }
  const options = items.map((name) => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    return opt;
  });
  selectEl.replaceChildren(...options);
}

async function loadResources(service, credsOverride) {
  const creds = credsOverride || state.credentials;
  if (!creds.accountName || !creds.accessKey) {
    setStatus(connectStatus, 'err', 'Enter both Storage Account Name and Access Key.');
    return;
  }

  const endpoint = service === 'blob' ? '/api/containers' : '/api/tables';
  const label = service === 'blob' ? 'containers' : 'tables';

  connectBtn.disabled = true;
  refreshBlobBtn.disabled = true;
  refreshTableBtn.disabled = true;
  setStatus(connectStatus, 'info', `Connecting and loading ${label}...`);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accountName: creds.accountName,
        accessKey: creds.accessKey
      })
    });
    const data = await res.json();

    if (!res.ok) {
      if (credsOverride) {
        state.credentials = { accountName: '', accessKey: '' };
        resetWorkspaces();
      } else {
        state.loaded[service] = false;
        if (service === 'blob') {
          setSelectPlaceholder(containerSelect, '-- Connect failed --');
          setBlobEnabled(false);
        } else {
          setSelectPlaceholder(tableSelect, '-- Connect failed --');
          setTableEnabled(false);
        }
      }
      setStatus(connectStatus, 'err', `Error (${res.status}): ${data.error}`);
      return;
    }

    state.isConnected = true;
    state.credentials = { ...creds };
    state.loaded[service] = true;

    if (service === 'blob') {
      const containers = Array.isArray(data.containers) ? data.containers : [];
      populateSelect(containerSelect, containers, '-- No containers found --');
      setBlobEnabled(containers.length > 0);
      clearStatus(uploadStatus);

      if (containers.length === 0) {
        setStatus(
          connectStatus,
          'info',
          'Connected, but no containers exist yet. Create one in Azure Portal, then click Refresh.'
        );
      } else {
        setStatus(connectStatus, 'ok', `Connected. Found ${containers.length} container(s).`);
      }
    } else {
      const tables = Array.isArray(data.tables) ? data.tables : [];
      populateSelect(tableSelect, tables, '-- No tables found --');
      setTableEnabled(tables.length > 0);
      clearStatus(tableFormStatus);
      clearStatus(tableBulkStatus);

      if (tables.length === 0) {
        setStatus(
          connectStatus,
          'info',
          'Connected, but no tables exist yet. Create a table in Azure Portal, then click Refresh.'
        );
      } else {
        setStatus(connectStatus, 'ok', `Connected. Found ${tables.length} table(s).`);
      }
    }
  } catch {
    if (credsOverride) {
      state.credentials = { accountName: '', accessKey: '' };
      resetWorkspaces();
    }
    setStatus(connectStatus, 'err', 'Network error calling backend.');
  } finally {
    connectBtn.disabled = false;
    refreshBlobBtn.disabled = !state.isConnected;
    refreshTableBtn.disabled = !state.isConnected;
  }
}

function handleCredentialInputChange() {
  const currentAccount = accountInput.value.trim();
  const currentKey = keyInput.value.trim();
  if (
    state.isConnected &&
    (currentAccount !== state.credentials.accountName || currentKey !== state.credentials.accessKey)
  ) {
    state.credentials = { accountName: '', accessKey: '' };
    clearStatus(connectStatus);
    resetWorkspaces();
  }
}

function validateKeyField(val, label) {
  if (!val) return `${label} is required.`;
  if (INVALID_KEY_CHARS_REGEX.test(val)) {
    return `${label} cannot contain /, \\, #, or ?.`;
  }
  return null;
}

function buildFormEntity() {
  const partitionKey = pkInput.value.trim();
  const rowKey = rkInput.value.trim();

  const pkErr = validateKeyField(partitionKey, 'PartitionKey');
  if (pkErr) return { error: pkErr };
  const rkErr = validateKeyField(rowKey, 'RowKey');
  if (rkErr) return { error: rkErr };

  const entity = { partitionKey, rowKey };
  const seenProps = new Set();
  const rows = Array.from(propRows.querySelectorAll('.prop-row'));

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const name = row.querySelector('.prop-name').value.trim();
    const type = row.querySelector('.prop-type').value;
    const rawValue = row.querySelector('.prop-value').value;

    if (!name && rawValue === '') {
      continue;
    }
    if (!name) {
      return { error: `Property row ${i + 1} is missing a Property Name.` };
    }
    if (RESERVED_PROP_NAMES.has(name)) {
      return { error: `"${name}" is a reserved property name and cannot be added here.` };
    }
    if (seenProps.has(name)) {
      return { error: `Duplicate property name "${name}".` };
    }
    seenProps.add(name);

    if (type === 'Number') {
      const trimmed = rawValue.trim();
      if (!trimmed) {
        return { error: `Property "${name}" requires a numeric value.` };
      }
      const num = Number(trimmed);
      if (!Number.isFinite(num)) {
        return { error: `Property "${name}" must be a valid finite number.` };
      }
      entity[name] = num;
    } else if (type === 'Boolean') {
      const normalized = rawValue.trim().toLowerCase();
      if (normalized !== 'true' && normalized !== 'false') {
        return { error: `Property "${name}" boolean value must be "true" or "false".` };
      }
      entity[name] = normalized === 'true';
    } else {
      entity[name] = rawValue;
    }
  }

  return { entity };
}

function parseCsvRows(text) {
  const input = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let fieldStartedQuoted = false;
  let justClosedQuote = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
          justClosedQuote = true;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (justClosedQuote) {
      if (ch === ',') {
        row.push({ value: field, quoted: fieldStartedQuoted });
        field = '';
        fieldStartedQuoted = false;
        justClosedQuote = false;
      } else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && input[i + 1] === '\n') i += 1;
        row.push({ value: field, quoted: fieldStartedQuoted });
        rows.push(row);
        row = [];
        field = '';
        fieldStartedQuoted = false;
        justClosedQuote = false;
      } else if (ch === ' ' || ch === '\t') {
        continue;
      } else {
        throw new Error(`Unexpected character "${ch}" after closing quote on row ${rows.length + 1}.`);
      }
      continue;
    }

    if (ch === '"' && field === '' && !fieldStartedQuoted) {
      inQuotes = true;
      fieldStartedQuoted = true;
    } else if (ch === ',') {
      row.push({ value: field, quoted: fieldStartedQuoted });
      field = '';
      fieldStartedQuoted = false;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && input[i + 1] === '\n') i += 1;
      row.push({ value: field, quoted: fieldStartedQuoted });
      if (!(row.length === 1 && row[0].value === '' && !row[0].quoted)) {
        rows.push(row);
      }
      row = [];
      field = '';
      fieldStartedQuoted = false;
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error('Unclosed quote in CSV input.');
  }
  if (field !== '' || fieldStartedQuoted || row.length > 0) {
    row.push({ value: field, quoted: fieldStartedQuoted });
    if (!(row.length === 1 && row[0].value === '' && !row[0].quoted)) {
      rows.push(row);
    }
  }

  return rows;
}

function coerceCsvValue(cell, header) {
  if (header === 'PartitionKey' || header === 'partitionKey' || header === 'RowKey' || header === 'rowKey') {
    return cell.value;
  }
  if (cell.quoted) {
    return cell.value;
  }
  const trimmed = cell.value.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    const isInt = !trimmed.includes('.');
    if (Number.isFinite(num) && (!isInt || Number.isSafeInteger(num))) {
      return num;
    }
  }
  return cell.value;
}

function parseBulkInput(format, rawText) {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { error: 'Paste JSON or CSV data (or load a file / sample) first.' };
  }

  let entities;
  if (format === 'json') {
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { error: 'Invalid JSON syntax.' };
    }
    entities = Array.isArray(parsed) ? parsed : [parsed];
  } else {
    let rows;
    try {
      rows = parseCsvRows(rawText);
    } catch (err) {
      return { error: err.message || 'Invalid CSV format.' };
    }
    if (rows.length < 2) {
      return { error: 'CSV must include a header row and at least one data row.' };
    }

    const headers = rows[0].map((cell) => cell.value.trim());
    if (headers.some((h) => !h)) {
      return { error: 'CSV header row cannot contain empty column names.' };
    }
    const headerSet = new Set(headers);
    if (headerSet.size !== headers.length) {
      return { error: 'CSV header row contains duplicate column names.' };
    }
    const hasPk = headerSet.has('PartitionKey') || headerSet.has('partitionKey');
    const hasRk = headerSet.has('RowKey') || headerSet.has('rowKey');
    if (!hasPk || !hasRk) {
      return { error: 'CSV headers must include PartitionKey and RowKey.' };
    }

    entities = [];
    for (let r = 1; r < rows.length; r += 1) {
      const cells = rows[r];
      if (cells.length !== headers.length) {
        return { error: `CSV row ${r} has ${cells.length} column(s), expected ${headers.length}.` };
      }
      const obj = {};
      for (let c = 0; c < headers.length; c += 1) {
        const header = headers[c];
        const val = coerceCsvValue(cells[c], header);
        if (val !== '') {
          obj[header] = val;
        }
      }
      entities.push(obj);
    }
  }

  if (entities.length === 0) {
    return { error: 'Provide at least 1 entity row.' };
  }
  if (entities.length > MAX_TABLE_ROWS) {
    return { error: `Maximum ${MAX_TABLE_ROWS} rows allowed per upload (found ${entities.length}).` };
  }

  for (let i = 0; i < entities.length; i += 1) {
    const item = entities[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { error: `Row ${i + 1} must be an object.` };
    }
    const rawPk = item.partitionKey !== undefined && item.partitionKey !== null && item.partitionKey !== ''
      ? item.partitionKey
      : item.PartitionKey;
    const rawRk = item.rowKey !== undefined && item.rowKey !== null && item.rowKey !== ''
      ? item.rowKey
      : item.RowKey;

    if (rawPk === undefined || rawPk === null || rawPk === '' || rawRk === undefined || rawRk === null || rawRk === '') {
      return { error: `Row ${i + 1} is missing PartitionKey or RowKey.` };
    }
    if (typeof rawPk === 'object' || typeof rawRk === 'object') {
      return { error: `Row ${i + 1} PartitionKey and RowKey must be primitive values.` };
    }
    const pkStr = String(rawPk);
    const rkStr = String(rawRk);
    if (INVALID_KEY_CHARS_REGEX.test(pkStr) || INVALID_KEY_CHARS_REGEX.test(rkStr)) {
      return { error: `Row ${i + 1} has disallowed key characters (/, \\, #, or ?).` };
    }
  }

  return { entities };
}

async function submitTableUpsert(tableName, mode, entities, statusEl, buttonEl) {
  const payload = {
    accountName: state.credentials.accountName,
    accessKey: state.credentials.accessKey,
    tableName,
    mode,
    entities
  };

  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  if (payloadBytes > MAX_TABLE_PAYLOAD_BYTES) {
    setStatus(statusEl, 'err', 'Request payload exceeds the 256 KB limit.');
    return;
  }

  buttonEl.disabled = true;
  setStatus(statusEl, 'info', `Upserting ${entities.length} row(s) into "${tableName}"...`);

  try {
    const res = await fetch('/api/tables/upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      setStatus(statusEl, 'err', `Upsert failed (${res.status}): ${data.error}`);
    } else {
      setStatus(
        statusEl,
        'ok',
        `${data.message} Verify in Azure Portal (Storage browser -> Tables).`
      );
    }
  } catch {
    setStatus(statusEl, 'err', 'Network error during table upsert.');
  } finally {
    buttonEl.disabled = !tableSelect.value;
  }
}

toggleKeyBtn.addEventListener('click', () => {
  const hidden = keyInput.type === 'password';
  keyInput.type = hidden ? 'text' : 'password';
  toggleKeyBtn.textContent = hidden ? 'Hide Key' : 'Show Key';
});

clearBtn.addEventListener('click', clearAll);
window.addEventListener('pagehide', clearAll);

accountInput.addEventListener('input', handleCredentialInputChange);
keyInput.addEventListener('input', handleCredentialInputChange);

navBlobBtn.addEventListener('click', () => setActiveService('blob'));
navTableBtn.addEventListener('click', () => setActiveService('table'));

tabFormBtn.addEventListener('click', () => setActiveTableTab('form'));
tabBulkBtn.addEventListener('click', () => setActiveTableTab('bulk'));

fmtJsonBtn.addEventListener('click', () => setBulkFormat('json'));
fmtCsvBtn.addEventListener('click', () => setBulkFormat('csv'));

loadSampleBtn.addEventListener('click', () => {
  bulkTextarea.value = SAMPLES[state.bulkFormat];
  clearStatus(tableBulkStatus);
});

addPropBtn.addEventListener('click', () => {
  propRows.appendChild(createPropRow());
});

connectBtn.addEventListener('click', () => {
  const accountName = accountInput.value.trim();
  const accessKey = keyInput.value.trim();
  state.loaded.blob = false;
  state.loaded.table = false;
  loadResources(state.activeService, { accountName, accessKey });
});

refreshBlobBtn.addEventListener('click', () => loadResources('blob'));
refreshTableBtn.addEventListener('click', () => loadResources('table'));

uploadBtn.addEventListener('click', async () => {
  const file = fileInput.files[0];
  const containerName = containerSelect.value;

  if (!containerName) {
    setStatus(uploadStatus, 'err', 'Select a container first.');
    return;
  }
  if (!file) {
    setStatus(uploadStatus, 'err', 'Pick a file to upload.');
    return;
  }
  if (file.size > MAX_BLOB_BYTES) {
    setStatus(uploadStatus, 'err', 'File is larger than 1 MB.');
    return;
  }

  uploadBtn.disabled = true;
  setStatus(uploadStatus, 'info', `Uploading "${file.name}"...`);

  try {
    const formData = new FormData();
    formData.append('accountName', state.credentials.accountName);
    formData.append('accessKey', state.credentials.accessKey);
    formData.append('containerName', containerName);
    formData.append('file', file);

    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });
    const data = await res.json();

    if (!res.ok) {
      setStatus(uploadStatus, 'err', `Upload failed (${res.status}): ${data.error}`);
    } else {
      setStatus(uploadStatus, 'ok', `${data.message} Verify in Azure Portal.`);
      fileInput.value = '';
    }
  } catch {
    setStatus(uploadStatus, 'err', 'Network error during upload.');
  } finally {
    uploadBtn.disabled = !containerSelect.value;
  }
});

upsertEntityBtn.addEventListener('click', async () => {
  const tableName = tableSelect.value;
  if (!tableName) {
    setStatus(tableFormStatus, 'err', 'Select a table first.');
    return;
  }

  const built = buildFormEntity();
  if (built.error) {
    setStatus(tableFormStatus, 'err', built.error);
    return;
  }

  await submitTableUpsert(
    tableName,
    formModeSelect.value,
    [built.entity],
    tableFormStatus,
    upsertEntityBtn
  );
});

bulkFileInput.addEventListener('change', async () => {
  const file = bulkFileInput.files[0];
  if (!file) return;

  if (file.size > MAX_TABLE_PAYLOAD_BYTES) {
    setStatus(tableBulkStatus, 'err', 'Selected file exceeds the 256 KB limit.');
    bulkFileInput.value = '';
    return;
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.csv')) {
    setBulkFormat('csv');
  } else if (lowerName.endsWith('.json')) {
    setBulkFormat('json');
  }

  try {
    bulkTextarea.value = await file.text();
    setStatus(tableBulkStatus, 'info', `Loaded "${file.name}" into editor.`);
  } catch {
    setStatus(tableBulkStatus, 'err', 'Failed to read selected file.');
  }
});

bulkUpsertBtn.addEventListener('click', async () => {
  const tableName = tableSelect.value;
  if (!tableName) {
    setStatus(tableBulkStatus, 'err', 'Select a table first.');
    return;
  }

  const parsed = parseBulkInput(state.bulkFormat, bulkTextarea.value);
  if (parsed.error) {
    setStatus(tableBulkStatus, 'err', parsed.error);
    return;
  }

  await submitTableUpsert(
    tableName,
    bulkModeSelect.value,
    parsed.entities,
    tableBulkStatus,
    bulkUpsertBtn
  );
});

resetWorkspaces();
setActiveService('blob');
setActiveTableTab('form');
setBulkFormat('json');
