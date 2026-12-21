const net = require("node:net"),
  dns = require("node:dns/promises");
function external(value) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.href.length > 3000
  )
    throw Error(
      "Use a public HTTPS page without credentials or a custom port.",
    );
  return url.href;
}
function publicIP(address) {
  if (net.isIP(address) !== 4) return false;
  const [a, b] = address.split(".").map(Number);
  return (
    a > 0 &&
    a < 224 &&
    a !== 10 &&
    a !== 127 &&
    !(a === 100 && b >= 64 && b <= 127) &&
    !(a === 169 && b === 254) &&
    !(a === 172 && b >= 16 && b <= 31) &&
    !(a === 192 && [0, 168].includes(b)) &&
    !(a === 198 && [18, 19].includes(b))
  );
}
async function readPage(value, signal) {
  const url = new URL(external(value));
  const ip = (await dns.lookup(url.hostname, { family: 4 })).address;
  if (!publicIP(ip)) throw Error("Only public web pages are supported.");
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const req = require("node:https").get(
      url,
      {
        family: 4,
        lookup: (_host, _options, cb) => cb(null, ip, 4),
        signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
        headers: {
          Accept: "text/html, text/plain",
          "User-Agent": "Ultron Desktop/1.0",
        },
      },
      (res) => {
        if (
          res.statusCode !== 200 ||
          !/^text\/(html|plain)/i.test(res.headers["content-type"] || "")
        ) {
          res.destroy();
          reject(
            Error(
              "Expected a direct public text or HTML page. HTTP " +
                res.statusCode,
            ),
          );
          return;
        }
        let body = "";
        res.setEncoding("utf8");
        res.on("error", reject);
        res.on("data", (chunk) => {
          body += chunk;
          if (body.length > 2000000) res.destroy(Error("Web page too large."));
        });
        res.on("end", () =>
          resolve(
            body
              .replace(
                /<(script|style|svg|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,
                " ",
              )
              .replace(/<[^>]*>/g, " ")
              .replaceAll("&amp;", "&")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 18000),
          ),
        );
      },
    );
    req.on("error", reject);
  });
}
module.exports = { external, publicIP, readPage };
