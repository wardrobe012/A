// 节点纯净度检测 for Loon
// 1) 先查当前出口 IP（走当前分流/节点）
// 2) 再查 ipure.dev 纯净度报告，弹窗显示
// 注意：测的是“当前出口”，先切到要测的节点再运行；
// 若 ipure.dev 被分流到别的策略组，结果对应那个出口。

const TITLE = "节点纯净度";

function fail(msg) {
  $notification.post(TITLE, "检测失败", String(msg || "未知错误"));
  $done();
}

function getJSON(url, cb) {
  $httpClient.get({ url: url, timeout: 15000, headers: { "User-Agent": "Loon/IP-Purity" } }, function (err, resp, data) {
    if (err) return cb(err);
    try { cb(null, JSON.parse(data)); } catch (e) { cb("接口返回非 JSON：" + String(data).slice(0, 120)); }
  });
}

$httpClient.get({ url: "https://api.ipify.org", timeout: 15000 }, function (err, resp, data) {
  const ip = String(data || "").trim();
  if (err || !/^[0-9a-fA-F.:]+$/.test(ip)) return fail("查出口 IP 失败：" + (err || ip || "无数据"));
  getJSON("https://ipure.dev/api/v1/ip/" + encodeURIComponent(ip), function (err2, r) {
    if (err2) return fail("查纯净度失败（" + ip + "）：" + err2);
    const s = (r && r.summary) || {};
    if (s.purity === undefined && !r.data) {
      return fail("接口无评分（" + ip + "），可能需要稍后再试");
    }
    const usageMap = { residential: "住宅", mobile: "移动", business: "商业", hosting: "机房/数据中心", education: "教育", government: "政府" };
    const nativeMap = { native: "原生", broadcast: "广播" };
    const lines = [];
    lines.push("出口 IP：" + ip + (s.country ? "（" + s.country + "）" : ""));
    if (s.purity !== undefined) lines.push("纯净度：" + s.purity + "/100" + (s.label ? " · " + s.label : ""));
    if (s.usage_type) lines.push("类型：" + (usageMap[s.usage_type] || s.usage_type));
    if (s.native_type) lines.push("原生/广播：" + (nativeMap[s.native_type] || s.native_type));
    if (s.asn && s.asn.name) lines.push("ASN：" + (s.asn.asn ? "AS" + s.asn.asn + " " : "") + s.asn.name);
    const f = s.flags || {};
    const flags = [];
    if (f.is_proxy) flags.push("代理");
    if (f.is_vpn) flags.push("VPN");
    if (f.is_tor) flags.push("Tor");
    if (f.is_hosting) flags.push("机房");
    if (f.is_relay) flags.push("中继");
    lines.push("标记：" + (flags.length ? flags.join("、") : "无"));
    if (s.primary_risks && s.primary_risks.length) lines.push("主要风险：" + s.primary_risks.slice(0, 3).join("；"));
    $notification.post(TITLE, "纯净度 " + (s.purity !== undefined ? s.purity : "?") + "/100", lines.join("\n"), "https://ipure.dev/ip/" + ip);
    $done();
  });
});
