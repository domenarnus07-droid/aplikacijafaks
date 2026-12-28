# © 2026 Domen Arnuš. Vse pravice pridržane.
# Izračuna zvoke za učenje v src/zvoki. Vse je krožno (šum iz spektra, dogodki čez rob), zato zanka nima šiva.
# Zagon: python skripte/zvoki.py [ime ...]   (potrebuje numpy, scipy in ffmpeg)
import pathlib, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.signal import lfilter

SR, DOLG = 44100, 38
N, ROB = SR * DOLG, SR // 5        # datoteka ima na obeh straneh še 0,2 s zanke, da mp3 ne pokvari stika
F = np.fft.rfftfreq(N, 1 / SR)
IZHOD = pathlib.Path(__file__).resolve().parent.parent / 'src/zvoki'


def pas(od, do, strmina=2):
    f = np.maximum(F, 1)
    return 1 / np.sqrt((1 + (od / f) ** (2 * strmina)) * (1 + (f / do) ** (2 * strmina)))


def sum_(r, oblika):
    s = np.fft.irfft(oblika * (r.normal(size=F.size) + 1j * r.normal(size=F.size)), N)
    return s / s.std()


def stereo(r, oblika, skupno=.4):
    s = sum_(r, oblika)
    return np.stack([skupno * s + (1 - skupno ** 2) ** .5 * sum_(r, oblika) for _ in 'LD'])


def pocasi(r, najvisja, od, do):
    """Počasno krožno nihanje med od in do."""
    n = max(2, int(najvisja * DOLG)); t = np.arange(N) / N
    s = sum(r.normal() / (k ** .5) * np.sin(2 * np.pi * (k * t + r.random())) for k in range(1, n + 1))
    return od + (do - od) * (s - s.min()) / np.ptp(s)


def dodaj(plast, zvok, kdaj, smer=0., moc=1.):
    i = (int(kdaj * SR) + np.arange(zvok.size)) % N
    plast[0, i] += zvok * moc * np.cos((smer + 1) * np.pi / 4)
    plast[1, i] += zvok * moc * np.sin((smer + 1) * np.pi / 4)


def prostor(r, x, trajanje, od, do, delez):
    """Odmev: krožna konvolucija s pojemajočim šumom."""
    n = int(trajanje * 1.4 * SR); t = np.arange(n) / SR
    for k in range(2):
        odziv = np.zeros(N); odziv[:n] = r.normal(size=n) * np.exp(-6.9 * t / trajanje) * np.minimum(1, t / .012)
        o = np.fft.rfft(odziv) * pas(od, do, 1); o /= np.sqrt((np.abs(o) ** 2).mean())
        x[k] = (1 - delez) * x[k] + delez * np.fft.irfft(np.fft.rfft(x[k]) * o, N)
    return x


def okno(n, noter=.3, ven=.3):
    a, b = max(1, int(n * noter)), max(1, int(n * ven)); w = np.ones(n)
    w[:a] = .5 - .5 * np.cos(np.pi * np.arange(a) / a); w[-b:] *= .5 + .5 * np.cos(np.pi * np.arange(b) / b)
    return w


def resonanca(x, f, sirina):
    q = np.exp(-np.pi * sirina / SR)
    return lfilter([1 - q], [1, -2 * q * np.cos(2 * np.pi * f / SR), q * q], x)


def piskaj(pot, trajanje, visji=.12):
    """Ton, ki drsi po točkah (čas 0..1, frekvenca)."""
    n = int(trajanje * SR); f = np.interp(np.linspace(0, 1, n), *zip(*pot)); faza = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(faza) + visji * np.sin(2 * faza) + visji * .3 * np.sin(3 * faza)


def dez(r):
    f = np.maximum(F, 20)
    x = stereo(r, pas(350, 9000, 1) * (f / 1000) ** -.15, .25) * .13 * pocasi(r, .2, .75, 1.15)
    x += stereo(r, pas(110, 420, 1), .5) * .035 * pocasi(r, .12, .6, 1.15)
    kapljice = np.zeros((2, N))
    for _ in range(DOLG * 190):                       # drobne kapljice na listje in tla
        n = int(r.uniform(.0015, .006) * SR); z = r.normal(size=n) * np.exp(-np.arange(n) / n * 5)
        dodaj(kapljice, z, r.random() * DOLG, r.uniform(-1, 1), min(1.6, r.lognormal(-1.3, 1.0)))
    for k in range(2): kapljice[k] = np.fft.irfft(np.fft.rfft(kapljice[k]) * pas(1500, 7500, 1), N)
    x += kapljice * 1.1
    for _ in range(DOLG * 16):                        # kaplja v lužo: mehurček, ki se dvigne v višino
        t = r.uniform(.012, .045); f0 = r.uniform(700, 2300); z = piskaj([(0, f0), (1, f0 * r.uniform(1.1, 1.6))], t, 0) * np.exp(-np.linspace(0, 6, int(t * SR)))
        dodaj(x, z * np.minimum(1, np.arange(z.size) / 30), r.random() * DOLG, r.uniform(-.9, .9), r.lognormal(-2.35, .7))
    for _ in range(DOLG * 3):                         # polica pod oknom
        n = int(.07 * SR); z = resonanca(r.normal(size=n) * np.exp(-np.arange(n) / 90), r.uniform(260, 620), 60); z /= np.abs(z).max()
        dodaj(x, z, r.random() * DOLG, r.uniform(-.5, .5), r.uniform(.08, .3))
    return prostor(r, x, .5, 200, 6000, .1)


def ocean(r):
    t = np.arange(N) / SR; f = np.maximum(F, 20)
    globoko, srednje, pena = stereo(r, pas(45, 260, 1), .6), stereo(r, pas(220, 1500, 1) * (f / 500) ** -.4, .35), stereo(r, pas(1400, 9500, 1) * (f / 3000) ** -.3, .15)
    x = globoko * .13 + srednje * .05 + pena * .012
    for zac, moc in ((1.5, .9), (11.2, 1.1), (20.3, .75), (29.0, 1.0)):
        d = (t - zac) % DOLG; smer = r.uniform(-.5, .5); lega = np.array([[1 - smer * .5], [1 + smer * .5]])
        val = lambda vrh, dvig, spust: np.where(d < vrh, np.exp(-((d - vrh) / dvig) ** 2), np.exp(-(np.maximum(d - vrh, 0) / spust) ** 1.15))
        x += moc * lega * (globoko * .34 * val(3.0, 1.5, 1.7) + srednje * .34 * val(3.5, .95, 1.5) + pena * .21 * val(4.0, .7, 2.5))
    zrna = np.repeat(r.exponential(size=N // 220 + 1), 220)[:N]
    x += stereo(r, pas(2500, 8000, 1), 0) * .022 * np.convolve(np.r_[zrna[-900:], zrna], np.hanning(900) / 450, 'valid')[:N]
    return prostor(r, x, 1.1, 150, 3500, .12)


def narava(r):
    f = np.maximum(F, 20); veter = pocasi(r, .22, .25, 1.15)
    x = stereo(r, pas(500, 5200, 1) * (f / 1000) ** -.6, .3) * .034 * veter ** 1.5 + stereo(r, pas(120, 330, 1), .6) * .007 * veter
    potok = np.zeros((2, N))
    for _ in range(DOLG * 85):                        # potok: veliko majhnih mehurčkov
        t = r.uniform(.015, .06); f0 = np.exp(r.uniform(np.log(380), np.log(2100))); z = piskaj([(0, f0), (1, f0 * r.uniform(1.03, 1.35))], t, 0)
        dodaj(potok, z * np.exp(-np.linspace(0, 5, z.size)) * np.minimum(1, np.arange(z.size) / 60), r.random() * DOLG, float(np.clip(r.normal(.35, .25), -1, 1)), r.lognormal(-3.2, .55))
    x += potok * .8 + stereo(r, pas(700, 3800, 1), .5) * .005
    ptici = np.zeros((2, N))
    def sinica(kdaj, smer, moc):
        a, b = r.uniform(4300, 4900), r.uniform(3300, 3800)
        for i in range(r.integers(4, 8)):
            for f1, t1, zamik in ((a, .085, 0), (b, .12, .115)): z = piskaj([(0, f1 * 1.03), (.25, f1), (1, f1 * .985)], t1, .05); dodaj(ptici, z * okno(z.size, .2, .5), kdaj + i * .29 + zamik, smer, moc)
    def kos(kdaj, smer, moc):
        for _ in range(r.integers(3, 6)):
            tocke = [(0, r.uniform(1700, 2700))]
            for q in np.linspace(.2, 1, r.integers(3, 6)): tocke.append((q, float(np.clip(tocke[-1][1] * r.uniform(.78, 1.28), 1500, 3200))))
            t = r.uniform(.22, .55); z = piskaj(tocke, t, .1) * (1 + .15 * np.sin(2 * np.pi * r.uniform(18, 30) * np.arange(int(t * SR)) / SR)); dodaj(ptici, z * okno(z.size, .15, .35), kdaj, smer, moc); kdaj += t + r.uniform(.04, .16)
        for _ in range(r.integers(3, 7)):
            f0 = r.uniform(4200, 6500); z = piskaj([(0, f0), (.5, f0 * r.uniform(.8, 1.2)), (1, f0 * .9)], .045, 0); dodaj(ptici, z * okno(z.size), kdaj, smer, moc * .3); kdaj += .06
    def taščica(kdaj, smer, moc):
        f0 = r.uniform(3600, 5200)
        for i in range(r.integers(9, 18)): z = piskaj([(0, f0 * 1.12), (1, f0 * .9)], .04, .04); dodaj(ptici, z * okno(z.size), kdaj + i * .062, smer, moc * (1 - i / 26)); f0 *= r.uniform(.975, 1.0)
    for kdaj in np.arange(.6, DOLG, 2.3):
        daljava = r.uniform(.3, 1)
        [sinica, kos, kos, taščica][r.integers(4)](kdaj + r.uniform(0, 1.4), r.uniform(-.95, .95), .15 * daljava)
    return x + prostor(r, ptici, 1.5, 700, 5200, .42)


def knjiznica(r):
    f = np.maximum(F, 20)
    x = stereo(r, pas(50, 420, 1) * (f / 100) ** -.5, .5) * .017 + stereo(r, pas(300, 2600, 1) * (f / 500) ** -.8, .3) * .006 * pocasi(r, .1, .7, 1.1)
    d = np.zeros((2, N))
    def sumec(trajanje, od, do):
        n = int(trajanje * SR); z = r.normal(size=n); fr = np.fft.rfftfreq(n, 1 / SR); z = np.fft.irfft(np.fft.rfft(z) / np.sqrt((1 + (od / np.maximum(fr, 1)) ** 2) * (1 + (fr / do) ** 4)), n); return z / z.std()
    def list_(kdaj, smer, moc):                        # list se dvigne, obrne in poleže
        z = sumec(.62, 900, 6500); t = np.linspace(0, 1, z.size); ov = .5 * np.exp(-((t - .2) / .12) ** 2) + np.exp(-((t - .55) / .11) ** 2) + .35 * np.exp(-((t - .8) / .06) ** 2)
        dodaj(d, z * ov * (.65 + .35 * np.repeat(r.random(z.size // 180 + 1), 180)[:z.size]), kdaj, smer, moc)
    def pero(kdaj, smer, moc):
        for _ in range(r.integers(5, 11)):
            for _ in range(r.integers(3, 7)): t = r.uniform(.05, .13); z = sumec(t, 1800, 5200); dodaj(d, z * okno(z.size, .4, .5), kdaj, smer, moc * r.uniform(.5, 1)); kdaj += t * r.uniform(.8, 1.25)
            kdaj += r.uniform(.08, .3)
    def korak(kdaj, smer, moc):
        n = int(.16 * SR); z = resonanca(r.normal(size=n) * np.exp(-np.arange(n) / 260), r.uniform(95, 150), 45); z /= np.abs(z).max(); dodaj(d, z, kdaj, smer, moc); z = sumec(.05, 700, 2600); dodaj(d, z * okno(z.size, .1, .8), kdaj + .015, smer, moc * .07)
    for kdaj, smer in ((2.2, -.5), (9.4, .6), (15.8, -.2), (24.1, .75), (31.5, -.7)): list_(kdaj, smer, r.uniform(.035, .06))
    for kdaj, smer in ((4.6, .35), (18.2, .35), (27.0, -.6)): pero(kdaj, smer, .013)
    for i in range(9): korak(11.0 + i * .58 + r.uniform(-.02, .02), -.9 + i * .2, .10 * (1 - abs(i - 4) / 7))
    n = int(.5 * SR); z = resonanca(r.normal(size=n) * np.exp(-np.arange(n) / 500), 135, 35); dodaj(d, z / np.abs(z).max(), 21.6, .5, .16)   # knjiga na mizo
    return x + prostor(r, d, 1.5, 120, 4200, .34)


def kavarna(r):
    f = np.maximum(F, 20); GLAS = [(730, 1090, 2440), (530, 1840, 2480), (270, 2290, 3010), (570, 840, 2410), (300, 870, 2240), (490, 1350, 1690), (640, 1190, 2390)]
    govor = np.zeros((2, N))
    for g in range(17):                               # pogovori: vsak glas ima svojo višino, hitrost in mesto
        zenski = g % 2; visina = r.uniform(175, 225) if zenski else r.uniform(92, 135); mere = 1.14 if zenski else 1.0; smer, moc = r.uniform(-1, 1), r.uniform(.35, 1); kdaj, konec = r.uniform(0, 3), DOLG - .5
        while kdaj < konec:
            zlogov = r.integers(4, 15); poudarek = r.uniform(1.05, 1.3)
            for i in range(zlogov):
                t = r.uniform(.11, .24) * (1.35 if i == zlogov - 1 else 1); n = int(t * SR); vis = visina * (poudarek - .33 * i / zlogov) * r.uniform(.94, 1.07)
                faza = np.cumsum(vis * (1 + .012 * np.sin(np.linspace(0, r.uniform(2, 6), n)))) / SR; izvor = 1 - 2 * (faza % 1) + .05 * r.normal(size=n)
                f1 = GLAS[r.integers(len(GLAS))]; z = sum(a * resonanca(izvor, fr * mere * r.uniform(.96, 1.04), b) for fr, a, b in zip(f1, (1, .6, .28), (80, 100, 140)))
                dodaj(govor, z / (z.std() + 1e-9) * okno(n, .22, .4), kdaj, smer, moc * r.uniform(.6, 1.05))
                if r.random() < .55: n2 = int(r.uniform(.03, .08) * SR); s = np.diff(r.normal(size=n2 + 1)); dodaj(govor, s * okno(n2), kdaj - .03, smer, moc * r.uniform(.03, .14))
                kdaj += t * r.uniform(.85, 1.08)
            kdaj += r.uniform(.35, 2.6)
    for k in range(2): govor[k] = np.fft.irfft(np.fft.rfft(govor[k]) * pas(170, 2300, 1), N)
    x = prostor(r, govor / govor.std(), .9, 180, 2600, .62) * .085
    x += stereo(r, pas(70, 700, 1) * (f / 200) ** -.5, .5) * .03
    d = np.zeros((2, N))
    def zven(kdaj, smer, moc):                         # skodelica in žlička
        f0 = r.uniform(1900, 3300); n = int(.35 * SR); t = np.arange(n) / SR
        dodaj(d, sum(a * np.sin(2 * np.pi * f0 * k * t + r.random() * 6) * np.exp(-t / tau) for k, a, tau in ((1, 1, .07), (1.62, .7, .05), (2.41, .5, .035), (3.3, .3, .02))) * np.minimum(1, t / .0008), kdaj, smer, moc)
    for _ in range(17):
        kdaj, smer = r.random() * DOLG, r.uniform(-.9, .9)
        for i in range(r.integers(1, 4)): zven(kdaj + i * r.uniform(.07, .2), smer, r.uniform(.012, .045))
    n = int(4.2 * SR); t = np.linspace(0, 1, n); para = sum_(r, pas(1700, 7500, 1))[:n] * np.minimum(1, t * 7) * np.minimum(1, (1 - t) * 5) * (1 + .3 * np.sin(2 * np.pi * 37 * t * 4.2)); dodaj(d, para, 14, .55, .03)
    n = int(3 * SR); t = np.linspace(0, 1, n); mlin = sum_(r, pas(260, 1500, 1))[:n] * (1 + .5 * np.sin(2 * np.pi * 96 * t * 3)) * np.minimum(1, t * 12) * np.minimum(1, (1 - t) * 8); dodaj(d, mlin, 30, .6, .03)
    return x + prostor(r, d, .9, 250, 5500, .4)


ZVOKI = {'dez': (dez, -25), 'kavarna': (kavarna, -25), 'knjiznica': (knjiznica, -32), 'ocean': (ocean, -24), 'narava': (narava, -28)}


def naredi(ime):
    funkcija, glasnost = ZVOKI[ime]
    x = funkcija(np.random.default_rng(sum(map(ord, ime))))
    for k in range(2): x[k] = np.fft.irfft(np.fft.rfft(x[k]) * pas(35, 19000), N)
    x *= 10 ** (glasnost / 20) / x.std()
    x = np.where(np.abs(x) > .6, np.sign(x) * (.6 + .35 * np.tanh((np.abs(x) - .6) / .35)), x)
    x = np.concatenate([x[:, -ROB:], x, x[:, :ROB]], 1)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', str(IZHOD / f'{ime}.mp3')], input=x.T.astype('<f4').tobytes(), check=True)
    return f'{ime}: vrh {np.abs(x).max():.2f}, {(IZHOD / f"{ime}.mp3").stat().st_size // 1024} KB'


if __name__ == '__main__':
    IZHOD.mkdir(exist_ok=True)
    with ProcessPoolExecutor(4) as p: print('\n'.join(p.map(naredi, sys.argv[1:] or ZVOKI)))
