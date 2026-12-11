import { lookup } from "node:dns/promises";
import net from "node:net";

function isPrivateIPv4(address) {
  const parts = address.split(".").map(Number);
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return true;
  }

  const [a, b, c] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168)) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224
  );
}

function parseIPv6(address) {
  const normalized = address.toLowerCase().split("%")[0];
  const ipv4Tail = normalized.match(/(?:^|:)(\d+\.\d+\.\d+\.\d+)$/);
  let value = normalized;

  if (ipv4Tail) {
    const parts = ipv4Tail[1].split(".").map(Number);
    if (parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
      return null;
    }
    const high = ((parts[0] << 8) | parts[1]).toString(16);
    const low = ((parts[2] << 8) | parts[3]).toString(16);
    value = normalized.replace(ipv4Tail[1], `${high}:${low}`);
  }

  const halves = value.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) {
    return null;
  }

  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((group) => !/^[\da-f]{1,4}$/.test(group))) {
    return null;
  }

  return groups.reduce((result, group) => (result << 16n) | BigInt(`0x${group}`), 0n);
}

function isPrivateIPv6(address) {
  const value = parseIPv6(address);
  if (value === null) return true;

  if (value >> 32n === 0xffffn) {
    const ipv4 = value & 0xffffffffn;
    return isPrivateIPv4(
      [24n, 16n, 8n, 0n].map((shift) => Number((ipv4 >> shift) & 255n)).join("."),
    );
  }

  const globalUnicast = value >> 125n === 1n;
  const documentation = value >> 96n === 0x20010db8n;
  const special2001 = value >> 105n === 0x2001n << 7n;
  const transition6to4 = value >> 112n === 0x2002n;
  const documentation3fff = value >> 108n === 0x3fff0n;

  return !globalUnicast || documentation || special2001 || transition6to4 || documentation3fff;
}

export function isPublicAddress(address) {
  const type = net.isIP(address);
  if (type === 4) return !isPrivateIPv4(address);
  if (type === 6) return !isPrivateIPv6(address);
  return false;
}

export function parseHttpUrl(input) {
  if (!input) return null;
  const explicitScheme = input.match(/^([a-z][a-z\d+.-]*):\/\//i)?.[1]?.toLowerCase();
  if (explicitScheme && explicitScheme !== "http" && explicitScheme !== "https") return null;

  const value = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  try {
    const url = new URL(value);
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

export async function isPublicHttpUrl(input, resolve = lookup) {
  const url = parseHttpUrl(input);
  if (!url) return false;

  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const addressType = net.isIP(hostname);
  if (addressType) return isPublicAddress(hostname);

  try {
    const addresses = await resolve(hostname, { all: true, verbatim: true });
    return addresses.length > 0 && addresses.every(({ address }) => isPublicAddress(address));
  } catch {
    return false;
  }
}
