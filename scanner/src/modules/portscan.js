import net from "net";
import dns from "dns/promises";

const COMMON_PORTS = [80, 443, 8080, 8443, 22, 3306, 6379];

/**
 * TCP 端口存活检测
 */
const checkPort = (host, port, timeout = 3000) => {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let resolved = false;

    const finish = (open) => {
      if (resolved) return;
      resolved = true;
      socket.destroy();
      resolve(open);
    };

    socket.setTimeout(timeout);
    socket.on("connect", () => finish(true));
    socket.on("timeout", () => finish(false));
    socket.on("error", () => finish(false));

    socket.connect(port, host);
  });
};

/**
 * 扫描常见端口（MVP 骨架）
 */
export const scanPorts = async (host, portRange = "common") => {
  const ports = portRange === "common" ? COMMON_PORTS : COMMON_PORTS;
  const openPorts = [];

  for (const port of ports) {
    const isOpen = await checkPort(host, port);
    if (isOpen) {
      openPorts.push(port);
    }
  }

  return openPorts;
};

export const isAlive = async (host) => {
  const p443 = await checkPort(host, 443);
  if (p443) return true;
  return checkPort(host, 80);
};

export const resolveHostIp = async (host) => {
  try {
    const result = await dns.lookup(host, { family: 4 });
    return result.address;
  } catch {
    return null;
  }
};
