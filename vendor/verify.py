"""Reproduce and verify the manifest-only security patches against Cargo's crate cache."""
import hashlib
import os
from pathlib import Path
import sys
import tarfile

ROOT = Path(__file__).resolve().parent
CACHE = Path(os.environ.get("CARGO_HOME", Path.home() / ".cargo")) / "registry/cache"
CRATES = {
    "rusqlite-0.40.2": (
        "23f2a97da3e3873c73cb2a2e71b35c40ff95e0b1eefa8d72d8499a6928c3b5b3",
        [(b'.dependencies.libsqlite3-sys]\nversion = "0.38.' + v + b'"',
          b'.dependencies.libsqlite3-sys]\nversion = "0.39"') for v in (b'1', b'2')],
    ),
    "neteq-0.8.3": (
        "57fbe9601485d95750187c92344fa056e75055027b00e375c53d9f4b8b883112",
        [(b'[dependencies.ringbuf]\nversion = "0.3"\n\n', b'')],
    ),
    "faster-hex-0.10.1": (
        "04839bdf9d8c10f66806fad16b852fc72aab80873aebc3cb69d85b4fa41543ed",
        [(b'.dependencies.heapless]\nversion = "0.8"', b'.dependencies.heapless]\nversion = "0.9.4"')],
    ),
}


def check(name, sha, changes):
    archive = next(CACHE.glob("index.crates.io-*/" + name + ".crate"))
    if hashlib.sha256(archive.read_bytes()).hexdigest() != sha:
        raise ValueError(f"Unexpected archive hash for {name}")
    expected = set()
    base = ROOT / name
    with tarfile.open(archive) as source:
        for member in source:
            path = Path(member.name).relative_to(name)
            if not member.isfile() or not (path.parts[0] in ("src", "examples", "benches", "tests") or
                    str(path) in ("Cargo.toml", "build.rs", "README.md", "LICENSE", "LICENSE-THIRD-PARTY", "test.csv", "bindings.md")):
                continue
            data = source.extractfile(member).read()
            if str(path) == "Cargo.toml":
                for old, new in changes:
                    if data.count(old) != 1:
                        raise ValueError(f"Unexpected manifest for {name}")
                    data = data.replace(old, new)
            if name.startswith("neteq-") and path.suffix == ".rs" and b"ringbuf" in data:
                raise ValueError("Review new ringbuf use before removing it")
            dest = base / path
            expected.add(dest)
            if sys.argv[1:] == ["--create"]:
                dest.parent.mkdir(exist_ok=True, parents=True)
                if not dest.exists():
                    dest.write_bytes(data)
            if dest.read_bytes() != data:
                raise ValueError(f"Unexpected edit to {dest}")
    if expected != {p for p in base.rglob("*") if p.is_file()}:
        raise ValueError(f"Unexpected files under {base}")
    print(f"Verified {name}")


if __name__ == "__main__":
    for crate, spec in CRATES.items():
        check(crate, *spec)
