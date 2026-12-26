"""Computes everything the example pages plot or quote, and prints the numbers they quote.

Run `python figures.py` to rebuild their figures.js files and flame.png. Needs numpy. Takes about
a minute on 20 cores.
"""

import json
import os
import struct
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
STEP = 0.1
STEPS = [4, 2, 1, 0.5, 0.2, 0.1, 0.05]
np.seterr(over="ignore", invalid="ignore")  # with a step of 4 the wave blows up
RAMP = ["f4f8fd", "cce3fd", "84b9f3", "338ced", "1b64be", "0e3d7e", "08264f"]


def stepper(length, grid, step=STEP):
    """Return a function that advances u [..., grid] by one step.

    Fourier modes in space, ETDRK4 in time (Kassam & Trefethen 2005).
    """
    k = 2 * np.pi / length * np.arange(grid // 2 + 1)
    growth = k**2 - k**4
    circle = np.exp(1j * np.pi * (np.arange(32) + 0.5) / 32)
    z = step * growth[:, None] + circle
    ez = np.exp(z)

    def average(values):
        return step * values.mean(axis=1).real

    full, half = np.exp(step * growth), np.exp(step * growth / 2)
    q = average((np.exp(z / 2) - 1) / z)
    w1 = average((-4 - z + ez * (4 - 3 * z + z**2)) / z**3)
    w2 = average(2 * (2 + z + ez * (z - 2)) / z**3)
    w3 = average((-4 - 3 * z - z**2 + ez * (4 - z)) / z**3)

    def mix(v):
        return -0.5j * k * np.fft.rfft(np.fft.irfft(v, n=grid) ** 2)

    def advance(u):
        v = np.fft.rfft(u)
        n0 = mix(v)
        a = half * v + q * n0
        n1 = mix(a)
        b = half * v + q * n1
        n2 = mix(b)
        c = half * a + q * (2 * n2 - n0)
        n3 = mix(c)
        return np.fft.irfft(full * v + w1 * n0 + w2 * (n1 + n2) + w3 * n3, n=grid)

    return advance


def noise(rng, states, grid):
    u = rng.normal(size=(states, grid))
    return u - u.mean(axis=-1, keepdims=True)


def settled(advance, states, grid, rng, step=STEP):
    """Random starts, run for 500 time units so the initial conditions are forgotten."""
    u = noise(rng, states, grid)
    for _ in range(round(500 / step)):
        u = advance(u)
    return u


def rms(u):
    """Typical size around the ring."""
    return np.sqrt((u**2).mean(axis=-1))


def flame(length=60, grid=256, duration=200):
    advance = stepper(length, grid)
    u = settled(advance, 1, grid, np.random.default_rng(1))[0]
    frames = []
    for i in range(round(duration / STEP)):
        if i % 2 == 0:
            frames.append(u)
        u = advance(u)
    return np.array(frames)  # [time, x]


def twins(length=22, grid=64, pairs=200, duration=600, gap=1e-6):
    """Runs A and B that start `gap` apart, every 4 time units: [time, run, pair, x]."""
    rng = np.random.default_rng(2)
    advance = stepper(length, grid)
    a = settled(advance, pairs, grid, rng)
    nudge = noise(rng, pairs, grid)
    nudge *= gap / rms(nudge)[:, None]
    both = np.stack([a, a + nudge])
    frames = []
    for i in range(round(duration / STEP) + 1):
        if i % round(4 / STEP) == 0:
            frames.append(both)
        both = advance(both)
    return np.arange(len(frames)) * 4, np.array(frames)


def growth(job):
    """Follow a tiny error along 50 runs of 8,000 time units on a ring of 22.

    The error is shrunk back to 1e-7 every 4 time units, so it never gets big enough to behave
    differently. Returns its log growth and the wave's typical height, both as
    [run, stretch of 500 time units].
    """
    seed, step, grid = job
    rng = np.random.default_rng(seed)
    advance = stepper(22, grid, step)
    u = settled(advance, 50, grid, rng, step)
    error = noise(rng, 50, grid)
    error *= 1e-7 / rms(error)[:, None]
    log_growth, height = np.zeros((2, 50, 16))
    for t in range(-100, 8000, 4):  # by time 0 the error points where growth is fastest
        both = np.stack([u, u + error])
        for _ in range(round(4 / step)):
            both = advance(both)
        u, error = both[0], both[1] - both[0]
        factor = rms(error) / 1e-7
        error /= factor[:, None]
        if t >= 0:
            log_growth[:, t // 500] += np.log(factor)
            height[:, t // 500] += rms(u) / 125
    return log_growth, height


def interval(per_run):
    """The average over runs, and the half-width of its 95% interval."""
    return per_run.mean(), 1.96 * per_run.std(ddof=1) / np.sqrt(len(per_run))


def path(step):
    """The same 100 waves followed for 400 time units, every 4 units: [time, wave, x]."""
    u = settled(stepper(22, 64), 100, 64, np.random.default_rng(3))
    advance = stepper(22, 64, step)
    frames = [u]
    for _ in range(100):
        for _ in range(round(4 / step)):
            u = advance(u)
        frames.append(u)
    return np.array(frames)


def write_png(path, shade):
    """Save shade [row, column] in 0..1 as a PNG, colored light to dark by RAMP."""
    stops = np.array([[int(c[i : i + 2], 16) for i in (0, 2, 4)] for c in RAMP])
    at = np.linspace(0, 1, len(stops))
    rgb = np.stack([np.interp(shade, at, stops[:, i]) for i in range(3)], axis=-1)
    rows = np.insert(rgb.round().astype(np.uint8).reshape(len(shade), -1), 0, 0, axis=1)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", shade.shape[1], shade.shape[0], 8, 2, 0, 0, 0)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(rows.tobytes(), 9))
        + chunk(b"IEND", b"")
    )


def save(page, **figures):
    (HERE / page / "figures.js").write_text(f"const figures = {json.dumps(figures)};\n")


def textbook_and_update():
    u = flame()
    limit = np.abs(u).max()
    write_png(HERE / "textbook/flame.png", (u.T[::-1] + limit) / (2 * limit))

    times, runs = twins()
    gaps = rms(runs[:, 0] - runs[:, 1])  # [time, pair]
    log_gap = np.log10(gaps).mean(axis=-1)
    growing = (times >= 40) & (times <= 200)
    rate = np.polyfit(times[growing], log_gap[growing] * np.log(10), 1)[0]
    print(f"textbook: largest |u| {limit:.2f}, gap grows at {rate:.4f} per time unit")
    level = 10 ** log_gap[times >= 500].mean()
    print(f"update: gap {10 ** log_gap[100]:.2f} at 400, {10 ** log_gap[125]:.2f} at 500, levels off at {level:.2f}")

    # Pair 67 follows the average most closely.
    moments = [
        {"time": t, "gap": float(f"{gaps[t // 4, 67]:.2g}"), "runs": runs[t // 4, :, 67].round(3).tolist()}
        for t in (0, 240, 300)
    ]
    line = {"time": times.tolist(), "logGap": log_gap.round(3).tolist()}
    save("textbook", slice=u[len(u) // 2, ::2].round(3).tolist(), moments=moments, twins=line)
    save("update", twins=line)


def paper_and_report(pool):
    others = [(step, 64) for step in STEPS if step != STEP] + [(STEP, 32), (STEP, 128)]
    jobs = [(seed, *setting) for seed, setting in enumerate([(STEP, 64)] * 40 + others * 10)]
    # Start the slowest first, so they don't hold everything up at the end.
    slowest = sorted(jobs, key=lambda job: job[2] / job[1], reverse=True)
    paths = pool.map(path, [*STEPS, 0.0125])
    done = dict(zip(slowest, pool.map(growth, slowest)))

    def runs(setting):
        parts = [done[job] for job in jobs if job[1:] == setting]
        return [np.concatenate(part) for part in zip(*parts)]

    for setting in [(STEP, 64), *others]:
        log_growth, height = runs(setting)
        rate, rate_error = interval(log_growth.sum(axis=1) / 8000)
        tall, tall_error = interval(height.mean(axis=1))
        print(
            f"step {setting[0]}, grid {setting[1]}: rate {rate:.5f} ± {rate_error:.5f}, "
            f"height {tall:.4f} ± {tall_error:.4f}, {len(height)} runs"
        )

    main, _ = runs((STEP, 64))
    lengths, scatter = [500, 1000, 2000, 4000, 8000], []
    for length in lengths:
        single = main.reshape(len(main), -1, length // 500).sum(axis=-1).ravel() / length
        scatter.append(single.std(ddof=1))
        print(f"runs of {length}: scatter {scatter[-1]:.5f}, times root length {scatter[-1] * length**0.5:.3f}")
        if length == 2000:
            low, high = np.quantile(single, [0.025, 0.975])
            print(f"  middle 95% from {low:.4f} to {high:.4f}, {np.mean(single < 0.0435):.1%} print as 0.043 or less")
            counts, edges = np.histogram(single, bins=np.arange(0.0305, 0.0665, 0.001))
            print(f"  {single.size} estimates, {single.size - counts.sum()} outside the plot")
    save("paper", edges=edges.round(4).tolist(), counts=counts.tolist(), lengths=lengths, scatter=scatter)

    *paths, truth = paths
    lasts = []
    for step, waves in zip(STEPS, paths):
        gap = rms(waves - truth)  # [time, wave]
        apart = ~(gap <= 0.1)
        lost = np.where(apart.any(axis=0), apart.argmax(axis=0) * 4, 400)
        lasts.append(np.quantile(lost, [0.1, 0.5, 0.9]).round().tolist())
        print(
            f"step {step}: gap {10 ** np.log10(gap[5]).mean():.1e} after 20, follows the true wave "
            f"for {lasts[-1][1]:.0f}, 8 in 10 between {lasts[-1][0]:.0f} and {lasts[-1][2]:.0f}"
        )
    save("report", steps=STEPS[1:], lasts=lasts[1:])


if __name__ == "__main__":
    textbook_and_update()
    with ProcessPoolExecutor(max(1, os.cpu_count() - 4)) as pool:
        paper_and_report(pool)
