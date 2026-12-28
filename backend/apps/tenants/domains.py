"""Custom domain helpers: cleaning what a seller types, the DNS records to add, and checking them."""

import ipaddress
import re
import socket
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout

from django.conf import settings

# Public suffixes with two labels that sellers in India commonly use; "shop.co.in" style names
# have their registrable domain one label further left.
TWO_LABEL_SUFFIXES = {
    "co.in", "net.in", "org.in", "firm.in", "gen.in", "ind.in", "ac.in", "edu.in", "gov.in", "res.in",
    "co.uk", "org.uk", "com.au", "net.au", "co.nz", "com.sg", "com.my", "co.za", "com.br", "co.jp",
}
LABEL = re.compile(r"^(?!-)[a-z0-9-]{1,63}(?<!-)$")
DNS_TIMEOUT_SECONDS = 6


class DomainError(ValueError):
    pass


def root_domain() -> str:
    return str(getattr(settings, "ZELLPRO_ROOT_DOMAIN", "zellpro.in")).lower().strip(".")


def store_address(store) -> str:
    """The store's built-in Zellpro address, e.g. mystore.zellpro.in."""
    return f"{store.slug}.{root_domain()}"


def cname_target(store) -> str:
    return (getattr(settings, "CUSTOM_DOMAIN_CNAME_TARGET", "") or store_address(store)).lower().strip(".")


def apex_ip() -> str:
    return str(getattr(settings, "CUSTOM_DOMAIN_A_RECORD", "") or "").strip()


def normalize_domain(raw: str) -> str:
    """Turns 'https://Shop.MyBrand.com/path' into 'shop.mybrand.com', or raises DomainError."""
    value = str(raw or "").strip().lower()
    value = re.sub(r"^[a-z][a-z0-9+.-]*://", "", value)
    value = value.split("/")[0].split("?")[0].split("#")[0]
    if "@" in value:
        raise DomainError("That looks like an email address. Enter a web address such as shop.mybrand.com.")
    value = value.split(":")[0].strip(".")
    if not value:
        raise DomainError("Enter your domain, for example shop.mybrand.com.")
    try:
        value = value.encode("idna").decode("ascii")
    except UnicodeError:
        raise DomainError("That domain has characters that can't be used.")
    try:
        ipaddress.ip_address(value)
        is_ip = True
    except ValueError:
        is_ip = False
    if is_ip:
        raise DomainError("Enter a domain name, not an IP address.")
    labels = value.split(".")
    if len(value) > 253 or len(labels) < 2 or not all(LABEL.match(part) for part in labels) or labels[-1].isdigit():
        raise DomainError("That isn't a valid domain. It should look like shop.mybrand.com.")
    root = root_domain()
    if value == root or value.endswith("." + root) or value == "localhost" or value.endswith(".localhost"):
        raise DomainError(f"This is already a Zellpro address. Enter a domain you own instead of one ending in {root}.")
    return value


def apex_of(domain: str) -> str:
    labels = domain.split(".")
    if len(labels) >= 3 and ".".join(labels[-2:]) in TWO_LABEL_SUFFIXES:
        return ".".join(labels[-3:])
    return ".".join(labels[-2:])


def is_apex(domain: str) -> bool:
    return domain == apex_of(domain)


def host_variants(host: str) -> list[str]:
    """A visitor on www.mybrand.com reaches the store connected as mybrand.com, and the other way round."""
    host = host.lower().strip(".")
    if host.startswith("www."):
        return [host, host[4:]]
    return [host, f"www.{host}"]


def dns_records(store, domain: str) -> list[dict]:
    """The records the seller adds at their domain provider. 'name' is what most providers call Host."""
    target = cname_target(store)
    if not is_apex(domain):
        host = domain[: -(len(apex_of(domain)) + 1)]
        return [{"type": "CNAME", "name": host, "value": target, "for": domain}]
    records = []
    if apex_ip():
        records.append({"type": "A", "name": "@", "value": apex_ip(), "for": domain})
    records.append({"type": "CNAME", "name": "www", "value": target, "for": f"www.{domain}"})
    return records


def _lookup(name: str):
    return socket.gethostbyname_ex(name)


def _resolve(name: str):
    """(canonical name and aliases, IPv4 addresses), or None when the name doesn't resolve."""
    with ThreadPoolExecutor(max_workers=1) as pool:
        try:
            canon, aliases, ips = pool.submit(_lookup, name).result(timeout=DNS_TIMEOUT_SECONDS)
        except (socket.gaierror, socket.herror, UnicodeError, FutureTimeout, OSError):
            return None
    names = {n.lower().strip(".") for n in [canon, *aliases] if n}
    return names, set(ips)


def check_domain(store, domain: str) -> dict:
    """Looks up the domain in public DNS and says whether it points at this store."""
    target = cname_target(store)
    if is_apex(domain) and not apex_ip():
        # Root domains can't hold a CNAME; without a server IP to point at, the www record is what we check.
        domain = f"www.{domain}"
    found = _resolve(domain)
    if not found:
        return {
            "connected": False,
            "reason": "not_found",
            "message": f"We can't find any DNS records for {domain} yet. If you've just added them, "
            "wait a few minutes and check again (it can take up to 24 hours).",
        }
    names, ips = found
    if target in names:
        return {"connected": True, "reason": "cname", "message": f"{domain} points to your store."}
    ip = apex_ip()
    if ip and ip in ips:
        return {"connected": True, "reason": "a_record", "message": f"{domain} points to your store."}
    target_found = _resolve(target)
    if target_found and ips & target_found[1]:
        return {"connected": True, "reason": "same_address", "message": f"{domain} points to your store."}
    where = ", ".join(sorted(ips)) or "another address"
    return {
        "connected": False,
        "reason": "wrong_target",
        "message": f"{domain} currently points somewhere else ({where}). Set the record to the value shown in step 2, "
        "and remove any older A or CNAME records for the same name.",
    }
