// ===== 状态与工具 =====
let currentUser = JSON.parse(localStorage.getItem("user") || "null");

function headers() {
  const h = { "Content-Type": "application/json" };
  if (currentUser) h["X-User-Id"] = currentUser.id;
  return h;
}

async function api(method, path, body) {
  const opt = { method, headers: headers() };
  if (body) opt.body = JSON.stringify(body);
  const res = await fetch("/api" + path, opt);
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status === 401) {
    // 登录态失效（如账号已被删除/禁用）→ 自动清理并回到登录页
    currentUser = null;
    localStorage.removeItem("user");
    if (typeof refreshUserUI === "function") refreshUserUI();
    if (typeof showAuth === "function") showAuth();
    throw new Error((data && data.detail) || "登录已失效，请重新登录");
  }
  if (!res.ok) throw new Error((data && data.detail) || "请求失败");
  return data;
}

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2200);
}

const ORDER_STATUS = {
  pending: "待确认", contacted: "已联系", negotiating: "洽谈中",
  closed: "已成交", abandoned: "已放弃",
};
const PAYMENT_STATUS = { unpaid: "待支付", paid: "已支付" };
const CONTENT_TYPE = { news: "新闻", case: "案例", material: "资料" };

function fmtMoney(n) { return "¥" + Number(n).toLocaleString(); }
function esc(s) { return (s == null ? "" : String(s)).replace(/[<>&]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c])); }

// ===== 通用弹窗 =====
function modal(html) {
  closeModal();
  const wrap = document.createElement("div");
  wrap.id = "modalWrap";
  wrap.style = "position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:50";
  wrap.onclick = e => { if (e.target === wrap) closeModal(); };
  wrap.innerHTML = `<div style="background:#fff;border-radius:8px;padding:20px;max-width:560px;width:90%;max-height:85vh;overflow:auto">
    ${html}
    <div style="text-align:right;margin-top:14px"><button class="ghost" onclick="closeModal()">关闭</button></div>
  </div>`;
  document.body.appendChild(wrap);
}
function closeModal() { const m = document.getElementById("modalWrap"); if (m) m.remove(); }

// ===== 视图切换：登录门 vs 主应用 =====
function showAuth() {
  document.getElementById("auth-view").hidden = false;
  document.getElementById("app-view").hidden = true;
}
function showApp() {
  document.getElementById("auth-view").hidden = true;
  document.getElementById("app-view").hidden = false;
}

// ===== 登录态渲染 =====
function refreshUserUI() {
  const label = document.getElementById("userLabel");
  const logoutBtn = document.getElementById("logoutBtn");
  const adminLinks = document.querySelectorAll(".admin-only");
  if (currentUser) {
    label.textContent = `${currentUser.phone}（${currentUser.role === "admin" ? "管理员" : "客户"}）`;
    logoutBtn.style.display = "";
    adminLinks.forEach(a => a.style.display = currentUser.role === "admin" ? "block" : "none");
  } else {
    label.textContent = "未登录";
    logoutBtn.style.display = "none";
    adminLinks.forEach(a => a.style.display = "none");
  }
}

function logout() {
  currentUser = null;
  localStorage.removeItem("user");
  refreshUserUI();
  showAuth();
  toast("已退出");
}

function setUser(u) {
  currentUser = u;
  localStorage.setItem("user", JSON.stringify(u));
  refreshUserUI();
}

// ===== 路由 =====
const main = document.getElementById("main");
function go(page) {
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("active", a.dataset.page === page));
  const fn = PAGES[page];
  if (fn) fn();
}
document.getElementById("nav").addEventListener("click", e => {
  if (e.target.dataset.page) go(e.target.dataset.page);
});

const PAGES = {};

// ===== 登录门：登录/注册切换 =====
function toggleAuthMode(toRegister) {
  document.getElementById("login-form").hidden = toRegister;
  document.getElementById("register-form").hidden = !toRegister;
  document.getElementById("auth-sub").textContent = toRegister ? "注册新账号（外部客户）" : "请登录后使用";
  document.getElementById("login-err").textContent = "";
  document.getElementById("reg-err").textContent = "";
}
document.getElementById("to-register").onclick = () => toggleAuthMode(true);
document.getElementById("to-login").onclick = () => toggleAuthMode(false);

document.getElementById("login-form").onsubmit = async (e) => {
  e.preventDefault();
  const errBox = document.getElementById("login-err");
  errBox.textContent = "";
  const phone = val("login-phone"), password = val("login-password"), code = val("login-code");
  try {
    const body = code ? { phone, code } : { phone, password };
    const u = await api("POST", "/auth/login", body);
    setUser(u);
    enterApp();
    toast("登录成功");
  } catch (err) { errBox.textContent = err.message; }
};

document.getElementById("register-form").onsubmit = async (e) => {
  e.preventDefault();
  const errBox = document.getElementById("reg-err");
  errBox.textContent = "";
  try {
    const u = await api("POST", "/auth/register", {
      phone: val("reg-phone"), password: val("reg-password"),
    });
    // 注册成功后直接登录进入
    const logged = await api("POST", "/auth/login", { phone: val("reg-phone"), password: val("reg-password") });
    setUser(logged);
    enterApp();
    toast("注册成功，已登录");
  } catch (err) { errBox.textContent = err.message; }
};

// 登录成功后进入主应用，落到默认页
function enterApp() {
  showApp();
  go(currentUser.role === "admin" ? "admin-orders" : "contents");
}

function val(id) { return document.getElementById(id).value.trim(); }

// ===== 内容浏览（前台）=====
PAGES.contents = async () => {
  main.innerHTML = `
  <div class="card">
    <div class="filters">
      <div><label>类型</label><select id="c_type">
        <option value="">全部</option><option value="news">新闻</option>
        <option value="case">案例</option><option value="material">资料</option></select></div>
      <div><label>分类</label><input id="c_cat" placeholder="如 行业动态"></div>
      <div><label>关键词</label><input id="c_kw" placeholder="标题搜索"></div>
      <div><button onclick="loadContents()">查询</button></div>
    </div>
    <div id="c_list">加载中…</div>
  </div>`;
  loadContents();
};

async function loadContents() {
  const type = val("c_type"), cat = val("c_cat"), kw = val("c_kw");
  let qs = [];
  if (type) qs.push("type=" + type);
  if (cat) qs.push("category=" + encodeURIComponent(cat));
  if (kw) qs.push("keyword=" + encodeURIComponent(kw));
  try {
    const list = await api("GET", "/contents" + (qs.length ? "?" + qs.join("&") : ""));
    document.getElementById("c_list").innerHTML = list.length ? list.map(c => `
      <div style="padding:12px 0;border-bottom:1px solid #eee">
        <span class="tag">${CONTENT_TYPE[c.type]}</span>
        <strong style="margin-left:8px">${esc(c.title)}</strong>
        <span class="muted" style="margin-left:8px">${esc(c.category)} · ${c.created_at.slice(0,10)}</span>
        <div class="muted" style="margin-top:6px">${esc((c.body||"").slice(0,120))}</div>
        ${c.attachment ? `<button class="sm ghost" style="margin-top:6px" onclick="viewDoc('${esc(c.attachment)}','${esc(c.title)}')">查看文档</button>
        <a class="sm ghost" style="margin-top:6px;display:inline-block;text-decoration:none" href="${esc(c.attachment)}" target="_blank" rel="noopener">新窗口打开</a>` : ""}
      </div>`).join("") : '<p class="muted">暂无内容</p>';
  } catch (e) {
    document.getElementById("c_list").innerHTML = `<p class="muted">加载失败：${esc(e.message)}</p>`;
    toast(e.message);
  }
}

// 查看 txt 文档：拉取内容并在弹窗中展示
async function viewDoc(url, title) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("文档读取失败");
    const text = await res.text();
    modal(`<h2>${esc(title || "文档")}</h2>
      <pre style="white-space:pre-wrap;word-break:break-word;background:#fafbfc;border:1px solid #eee;border-radius:6px;padding:12px;max-height:60vh;overflow:auto;font-family:inherit;font-size:13px">${esc(text)}</pre>`);
  } catch (e) { toast(e.message); }
}

// ===== 我要下单 =====
PAGES.order = () => {
  if (!currentUser) { toast("请先登录"); return showAuth(); }
  main.innerHTML = `
  <div class="card">
    <h2>工程报价下单</h2>
    <div class="hint">定金规则：工程金额 ≥ 1 亿元 → 默认 ¥10,000；&lt; 1 亿元 → 默认 ¥5,000（自动填入，可修改）</div>
    <div class="row"><div>
      <label>工程名称 *</label><input id="o_name">
    </div><div>
      <label>工程金额（元）*</label><input id="o_amount" type="number" oninput="previewDeposit()">
    </div></div>
    <div class="row"><div>
      <label>定金（元）*</label><input id="o_deposit" type="number" value="5000" placeholder="根据金额自动填入，可修改">
    </div><div>
      <label>工程地点 *</label><input id="o_loc">
    </div></div>
    <div class="row"><div>
      <label>工程类型 *</label><input id="o_type">
    </div><div>
      <label>联系人姓名 *</label><input id="o_cname">
    </div></div>
    <div class="row"><div>
      <label>联系人手机号 *</label><input id="o_cphone" value="${esc(currentUser.phone)}">
    </div><div>
      <label>联系人微信号 *</label><input id="o_cwechat" value="${esc(currentUser.wechat)}" placeholder="便于客服联系">
    </div></div>
    <label>工程描述</label><textarea id="o_desc"></textarea>
    <label>备注</label><textarea id="o_remark"></textarea>
    <div style="margin-top:14px"><button onclick="submitOrder()">提交订单</button></div>
  </div>`;
};

function previewDeposit() {
  const amt = Number(val("o_amount") || 0);
  document.getElementById("o_deposit").value = amt >= 100000000 ? 10000 : 5000;
}

async function submitOrder() {
  try {
    const order = await api("POST", "/orders", {
      project_name: val("o_name"), project_amount: val("o_amount"),
      deposit: val("o_deposit"),  // 使用用户填写的定金（可修改）
      project_location: val("o_loc"), project_type: val("o_type"),
      project_desc: val("o_desc"), contact_name: val("o_cname"),
      contact_phone: val("o_cphone"), contact_wechat: val("o_cwechat"),
      remark: val("o_remark"),
    });
    toast("下单成功，请支付定金");
    showPayModal(order);  // 下单后弹出支付二维码
  } catch (e) { toast(e.message); }
}

// 支付二维码弹窗：模拟扫码支付定金
function showPayModal(order) {
  modal(`<h2>支付定金</h2>
    <p class="muted" style="margin-bottom:4px">工程：${esc(order.project_name)}</p>
    <p style="font-size:22px;font-weight:600;color:#1f6feb;margin-bottom:14px">应付定金 ${fmtMoney(order.deposit)}</p>
    <div style="text-align:center">
      ${qrSvg("PAY-ORDER-" + order.id + "-" + order.deposit)}
      <p class="muted" style="margin-top:8px">请使用微信 / 支付宝扫码支付（演示）</p>
    </div>
    <div style="text-align:center;margin-top:16px">
      <button onclick="confirmPay(${order.id})">确认已支付</button>
    </div>`);
}

// 生成一个确定性的伪二维码图案（纯演示，非真实可扫）
function qrSvg(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) { h = (h * 31 + seed.charCodeAt(i)) >>> 0; }
  const N = 21, cell = 9, pad = 12, size = N * cell + pad * 2;
  let rects = "";
  // 三个定位角（左上、右上、左下）
  const finder = (gx, gy) => {
    let s = "";
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
      const border = x === 0 || x === 6 || y === 0 || y === 6;
      const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
      if (border || core) s += `<rect x="${pad+(gx+x)*cell}" y="${pad+(gy+y)*cell}" width="${cell}" height="${cell}"/>`;
    }
    return s;
  };
  const inFinder = (x, y) =>
    (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (inFinder(x, y)) continue;
      h = (h * 1103515245 + 12345) >>> 0;  // LCG 伪随机
      if ((h >>> 16) & 1) rects += `<rect x="${pad+x*cell}" y="${pad+y*cell}" width="${cell}" height="${cell}"/>`;
    }
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="background:#fff;border:1px solid #e3e6ea;border-radius:8px">
    <g fill="#000">${finder(0,0)}${finder(N-7,0)}${finder(0,N-7)}${rects}</g></svg>`;
}

async function confirmPay(orderId) {
  try {
    await api("POST", "/orders/" + orderId + "/pay");
    closeModal();
    toast("支付成功");
    go("myorders");
  } catch (e) { toast(e.message); }
}

// 已有订单重新拉起支付弹窗（我的订单列表「去支付」）
async function payExisting(orderId) {
  try {
    const order = await api("GET", "/orders/" + orderId);
    if (order.payment_status === "paid") { toast("该订单已支付"); return loadMyOrders(); }
    showPayModal(order);
  } catch (e) { toast(e.message); }
}

// ===== 我的订单 =====
PAGES.myorders = async () => {
  if (!currentUser) { toast("请先登录"); return showAuth(); }
  main.innerHTML = `
  <div class="card">
    <div class="filters">
      <div><label>状态</label><select id="mo_status" onchange="loadMyOrders()">
        <option value="">全部</option>${Object.entries(ORDER_STATUS).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}
      </select></div>
    </div>
    <div id="mo_list">加载中…</div>
  </div>`;
  loadMyOrders();
};

async function loadMyOrders() {
  const st = val("mo_status");
  try {
    const list = await api("GET", "/orders" + (st ? "?status=" + st : ""));
    document.getElementById("mo_list").innerHTML = list.length ? `<table>
      <tr><th>工程名称</th><th>金额</th><th>定金</th><th>地点</th><th>状态</th><th>支付</th><th>时间</th><th></th></tr>
      ${list.map(o=>`<tr>
        <td>${esc(o.project_name)}</td><td>${fmtMoney(o.project_amount)}</td>
        <td>${fmtMoney(o.deposit)}</td><td>${esc(o.project_location)}</td>
        <td><span class="tag">${ORDER_STATUS[o.status]}</span></td>
        <td>${o.payment_status === "paid"
          ? '<span class="tag" style="background:#e6f7ec;color:#1a7f37">已支付</span>'
          : '<span class="tag" style="background:#fff1f0;color:#d4380d">待支付</span>'}</td>
        <td class="muted">${o.created_at.slice(0,16).replace("T"," ")}</td>
        <td>
          <button class="sm ghost" onclick="showOrderDetail(${o.id})">详情</button>
          ${o.payment_status === "unpaid" ? `<button class="sm" onclick='payExisting(${o.id})'>去支付</button>` : ""}
        </td>
      </tr>`).join("")}</table>` : '<p class="muted">暂无订单</p>';
  } catch (e) {
    document.getElementById("mo_list").innerHTML = `<p class="muted">加载失败：${esc(e.message)}</p>`;
    toast(e.message);
  }
}

async function showOrderDetail(id) {
  try {
    const o = await api("GET", "/orders/" + id);
    let logs = [];
    try { logs = await api("GET", "/orders/" + id + "/logs"); } catch (e) { /* 历史拉取失败不阻断详情 */ }
    const row = (k, v) => `<tr><td class="muted" style="width:110px">${k}</td><td>${v}</td></tr>`;
    const timeline = logs.length
      ? `<table>${logs.map(l => row(
          l.created_at.slice(0,16).replace("T"," "),
          `${l.from_status ? ORDER_STATUS[l.from_status] + " → " : ""}<span class="tag">${ORDER_STATUS[l.to_status]}</span>`
        )).join("")}</table>`
      : '<p class="muted">暂无状态变更记录</p>';
    modal(`<h2>订单详情</h2><table>
      ${row("工程名称", esc(o.project_name))}
      ${row("工程金额", fmtMoney(o.project_amount))}
      ${row("定金", fmtMoney(o.deposit))}
      ${row("工程地点", esc(o.project_location))}
      ${row("工程类型", esc(o.project_type))}
      ${row("工程描述", esc(o.project_desc) || '<span class="muted">无</span>')}
      ${row("联系人", esc(o.contact_name))}
      ${row("联系电话", esc(o.contact_phone))}
      ${row("联系微信", esc(o.contact_wechat))}
      ${row("备注", esc(o.remark) || '<span class="muted">无</span>')}
      ${row("当前状态", `<span class="tag">${ORDER_STATUS[o.status]}</span>`)}
      ${row("支付状态", o.payment_status === "paid"
        ? `<span class="tag" style="background:#e6f7ec;color:#1a7f37">已支付${o.paid_at ? "（" + o.paid_at.slice(0,16).replace("T"," ") + "）" : ""}</span>`
        : `<span class="tag" style="background:#fff1f0;color:#d4380d">待支付</span> <button class="sm" onclick='payExisting(${o.id});closeModal()'>去支付</button>`)}
      ${row("下单时间", o.created_at.slice(0,16).replace("T"," "))}
    </table>
    <h2 style="margin-top:18px">状态变更记录</h2>${timeline}`);
  } catch (e) { toast(e.message); }
}

// ===== 后台：用户管理 =====
PAGES["admin-users"] = async () => {
  main.innerHTML = `<div class="card">
    <div class="filters">
      <div><label>搜索手机号/微信号</label><input id="au_kw"></div>
      <div><label>角色</label><select id="au_role">
        <option value="">全部</option><option value="customer">客户</option><option value="admin">管理员</option>
      </select></div>
      <div><label>状态</label><select id="au_status">
        <option value="">全部</option><option value="active">启用</option><option value="disabled">禁用</option>
      </select></div>
      <div><button onclick="loadAdminUsers()">查询</button></div>
    </div>
    <div id="au_list">加载中…</div></div>`;
  loadAdminUsers();
};

async function loadAdminUsers() {
  const kw = val("au_kw"), role = val("au_role"), status = val("au_status");
  let qs = [];
  if (kw) qs.push("keyword=" + encodeURIComponent(kw));
  if (role) qs.push("role=" + role);
  if (status) qs.push("status=" + status);
  try {
    const list = await api("GET", "/admin/users" + (qs.length ? "?" + qs.join("&") : ""));
    document.getElementById("au_list").innerHTML = `<table>
      <tr><th>手机号</th><th>微信号</th><th>角色</th><th>状态</th><th>操作</th></tr>
      ${list.map(u=>`<tr>
        <td>${esc(u.phone)}</td><td>${esc(u.wechat)}</td>
        <td>${u.role==="admin"?"管理员":"客户"}</td>
        <td>${u.status==="active"?"启用":"<span style='color:#c00'>禁用</span>"}</td>
        <td>
          <button class="sm ghost" onclick="copyContact('${esc(u.phone)}','${esc(u.wechat)}')">复制联系方式</button>
          <button class="sm" onclick="toggleUser(${u.id})">${u.status==="active"?"禁用":"启用"}</button>
        </td></tr>`).join("")}</table>`;
  } catch (e) {
    document.getElementById("au_list").innerHTML = `<p class="muted">加载失败：${esc(e.message)}</p>`;
    toast(e.message);
  }
}

function copyContact(phone, wechat) {
  navigator.clipboard.writeText(`手机号：${phone}  微信号：${wechat}`).then(()=>toast("已复制"));
}
async function toggleUser(id) {
  try { await api("POST", `/admin/users/${id}/toggle`); toast("已更新"); loadAdminUsers(); }
  catch (e) { toast(e.message); }
}

// ===== 后台：订单管理 =====
PAGES["admin-orders"] = async () => {
  main.innerHTML = `<div class="card">
    <div class="filters">
      <div><label>状态</label><select id="ao_status">
        <option value="">全部</option>${Object.entries(ORDER_STATUS).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}
      </select></div>
      <div><label>起始日期</label><input type="date" id="ao_start"></div>
      <div><label>结束日期</label><input type="date" id="ao_end"></div>
      <div><button onclick="loadAdminOrders()">查询</button></div>
    </div>
    <div id="ao_list">加载中…</div></div>`;
  loadAdminOrders();
};

async function loadAdminOrders() {
  const st = val("ao_status"), start = val("ao_start"), end = val("ao_end");
  let qs = [];
  if (st) qs.push("status=" + st);
  if (start) qs.push("start=" + start);
  if (end) qs.push("end=" + end);
  try {
    const list = await api("GET", "/admin/orders" + (qs.length ? "?" + qs.join("&") : ""));
    document.getElementById("ao_list").innerHTML = list.length ? `<table>
      <tr><th>工程名称</th><th>金额</th><th>定金</th><th>联系人</th><th>状态</th><th>改状态</th></tr>
      ${list.map(o=>`<tr>
        <td>${esc(o.project_name)}<div class="muted">${esc(o.project_location)} · ${esc(o.project_type)}</div></td>
        <td>${fmtMoney(o.project_amount)}</td><td>${fmtMoney(o.deposit)}</td>
        <td>${esc(o.contact_name)}<div class="muted">${esc(o.contact_phone)} / ${esc(o.contact_wechat)}</div></td>
        <td><span class="tag">${ORDER_STATUS[o.status]}</span></td>
        <td>
          <select id="aos_${o.id}">${Object.entries(ORDER_STATUS).map(([k,v])=>`<option value="${k}" ${k===o.status?"selected":""}>${v}</option>`).join("")}</select>
          <input id="aon_${o.id}" placeholder="跟进备注" style="margin-top:4px">
          <button class="sm" style="margin-top:4px" onclick="updateOrder(${o.id})">保存</button>
        </td></tr>`).join("")}</table>` : '<p class="muted">暂无订单</p>';
  } catch (e) {
    document.getElementById("ao_list").innerHTML = `<p class="muted">加载失败：${esc(e.message)}</p>`;
    toast(e.message);
  }
}

async function updateOrder(id) {
  try {
    await api("POST", `/admin/orders/${id}/status`, {
      status: document.getElementById("aos_"+id).value,
      note: document.getElementById("aon_"+id).value.trim() || null,
    });
    toast("状态已更新，日志已记录");
    loadAdminOrders();
  } catch (e) { toast(e.message); }
}

// ===== 后台：内容管理 =====
PAGES["admin-contents"] = async () => {
  main.innerHTML = `
  <div class="card">
    <h2 id="ac_formTitle">发布内容</h2>
    <input type="hidden" id="ac_id">
    <div class="row"><div>
      <label>类型</label><select id="ac_type"><option value="news">新闻</option><option value="case">案例</option><option value="material">资料</option></select>
    </div><div>
      <label>分类</label><input id="ac_cat" placeholder="如 行业动态">
    </div></div>
    <label>标题</label><input id="ac_title">
    <label>正文</label><textarea id="ac_body"></textarea>
    <div class="row"><div>
      <label>封面图 URL</label><input id="ac_cover">
    </div><div>
      <label>附件文档（仅支持 .txt）</label>
      <input type="file" id="ac_file" accept=".txt" onchange="uploadAttachment()">
      <input type="hidden" id="ac_att">
      <div class="muted" id="ac_att_info" style="margin-top:4px"></div>
    </div></div>
    <label>发布状态</label><select id="ac_pub"><option value="published">立即发布</option><option value="draft">草稿</option></select>
    <div style="margin-top:14px">
      <button id="ac_submit" onclick="submitContent()">发布</button>
      <button class="ghost" id="ac_cancel" style="display:none" onclick="resetContentForm()">取消编辑</button>
    </div>
  </div>
  <div class="card"><h2>全部内容</h2><div id="ac_list">加载中…</div></div>`;
  loadAdminContents();
};

function contentFormData() {
  return {
    type: val("ac_type"), category: val("ac_cat"), title: val("ac_title"),
    body: val("ac_body"), cover_image: val("ac_cover") || null,
    attachment: val("ac_att") || null, publish_status: val("ac_pub"),
  };
}

function resetContentForm() {
  ["ac_id","ac_cat","ac_title","ac_body","ac_cover","ac_att"].forEach(i=>document.getElementById(i).value="");
  const f = document.getElementById("ac_file"); if (f) f.value = "";
  const info = document.getElementById("ac_att_info"); if (info) info.textContent = "";
  document.getElementById("ac_type").value = "news";
  document.getElementById("ac_pub").value = "published";
  document.getElementById("ac_formTitle").textContent = "发布内容";
  document.getElementById("ac_submit").textContent = "发布";
  document.getElementById("ac_cancel").style.display = "none";
}

// 上传附件（.txt），成功后把 URL 写入隐藏字段
async function uploadAttachment() {
  const fileInput = document.getElementById("ac_file");
  const info = document.getElementById("ac_att_info");
  const file = fileInput.files[0];
  if (!file) return;
  info.textContent = "上传中…";
  try {
    const fd = new FormData();
    fd.append("file", file);
    // 上传不走 api()（那是 JSON），单独 fetch，带身份头
    const h = {};
    if (currentUser) h["X-User-Id"] = currentUser.id;
    const res = await fetch("/api/admin/upload", { method: "POST", headers: h, body: fd });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error((data && data.detail) || "上传失败");
    document.getElementById("ac_att").value = data.url;
    info.innerHTML = `已上传：${esc(data.original_name)} <a href="${esc(data.url)}" target="_blank">查看</a>`;
    toast("文档已上传");
  } catch (e) {
    info.textContent = "上传失败：" + e.message;
    toast(e.message);
  }
}

async function submitContent() {
  const id = val("ac_id");
  try {
    if (id) {
      await api("PUT", "/admin/contents/" + id, contentFormData());
      toast("已保存");
    } else {
      await api("POST", "/admin/contents", contentFormData());
      toast("已发布");
    }
    resetContentForm();
    loadAdminContents();
  } catch (e) { toast(e.message); }
}

let _contentCache = [];
function editContent(id) {
  const c = _contentCache.find(x => x.id === id);
  if (!c) return;
  document.getElementById("ac_id").value = c.id;
  document.getElementById("ac_type").value = c.type;
  document.getElementById("ac_cat").value = c.category;
  document.getElementById("ac_title").value = c.title;
  document.getElementById("ac_body").value = c.body || "";
  document.getElementById("ac_cover").value = c.cover_image || "";
  document.getElementById("ac_att").value = c.attachment || "";
  const info = document.getElementById("ac_att_info");
  const f = document.getElementById("ac_file"); if (f) f.value = "";
  info.innerHTML = c.attachment
    ? `已有文档：<a href="${esc(c.attachment)}" target="_blank">查看</a>（重新选择文件可替换）`
    : "";
  document.getElementById("ac_pub").value = c.publish_status;
  document.getElementById("ac_formTitle").textContent = "编辑内容 #" + c.id;
  document.getElementById("ac_submit").textContent = "保存";
  document.getElementById("ac_cancel").style.display = "";
  window.scrollTo(0, 0);
}

async function loadAdminContents() {
  try {
    const list = await api("GET", "/admin/contents");
    _contentCache = list;
    document.getElementById("ac_list").innerHTML = list.length ? `<table>
      <tr><th>类型</th><th>标题</th><th>分类</th><th>状态</th><th>操作</th></tr>
      ${list.map(c=>`<tr>
        <td>${CONTENT_TYPE[c.type]}</td><td>${esc(c.title)}</td><td>${esc(c.category)}</td>
        <td>${c.publish_status==="published"?"已发布":"草稿"}</td>
        <td>
          <button class="sm ghost" onclick="editContent(${c.id})">编辑</button>
          <button class="sm" onclick="deleteContent(${c.id})">删除</button>
        </td>
      </tr>`).join("")}</table>` : '<p class="muted">暂无内容</p>';
  } catch (e) {
    document.getElementById("ac_list").innerHTML = `<p class="muted">加载失败：${esc(e.message)}</p>`;
    toast(e.message);
  }
}

async function deleteContent(id) {
  if (!confirm("确认删除？")) return;
  try { await api("DELETE", "/admin/contents/" + id); toast("已删除"); loadAdminContents(); }
  catch (e) { toast(e.message); }
}

// ===== 启动 =====
// 退出：用事件委托绑在 document 上，最稳妥（不受 DOM 重渲染/绑定时机影响）
document.addEventListener("click", function (e) {
  const t = e.target;
  if (t && t.id === "logoutBtn") {
    e.preventDefault();
    logout();
  }
});

refreshUserUI();
if (currentUser) {
  enterApp();
} else {
  showAuth();
}


