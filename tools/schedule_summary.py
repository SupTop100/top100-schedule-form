# -*- coding: utf-8 -*-
"""Кто как ответил в форме «Ваш график»: python3 tools/schedule_summary.py [--file ответы.json] [--csv график.csv] [--team]

Без --file читает сервер бота-помощника; ключ берёт из ~/.config/top100/helper_bot.env и не печатает.
Если эксперт ответил несколько раз, берём последний ответ. Если рядом лежит experts.txt
(по одному «Имя Фамилия» на строку, в git не попадает), покажет, кто ещё не ответил.
"""
import argparse
import csv
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEEK = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
URL = "https://suptop100-top100-helper-bot-01f4.twc1.net/survey/results"


def questions():
    s = open(os.path.join(HERE, "questions.js"), encoding="utf-8").read()
    return json.loads(s[s.index("{"): s.rindex("}") + 1])


def fetch(survey):
    key = ""
    for line in open(os.path.expanduser("~/.config/top100/helper_bot.env"), encoding="utf-8"):
        if line.strip().startswith("ADMIN_KEY="):
            key = line.split("=", 1)[1].strip().strip("'\"")
    if not key:
        sys.exit("нет ADMIN_KEY в ~/.config/top100/helper_bot.env")
    req = urllib.request.Request(f"{URL}?key={key}&s={survey}", headers={"User-Agent": "top100-survey-summary"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def norm(name):
    """Порядок имени и фамилии, регистр и «ё» не важны."""
    return " ".join(sorted(name.lower().replace("ё", "е").split()))


def answer(q, a):
    v = a.get(q["id"], "")
    text = ", ".join(v) if isinstance(v, list) else str(v)
    more = a.get(q["id"] + "_other")
    return f"{text}: {more}" if more else text


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file")
    ap.add_argument("--csv")
    ap.add_argument("--team", action="store_true", help="проверочные ответы коллег")
    args = ap.parse_args()
    S = questions()
    data = json.load(open(args.file, encoding="utf-8")) if args.file else fetch(S["id"])
    last = {}
    for r in sorted(data["answers"], key=lambda r: r["at"]):
        if (r["src"] == "team") == args.team:
            last[norm(r["a"].get("name", "без имени"))] = r
    rows = sorted(last.values(), key=lambda r: r["a"].get("name", ""))
    qs = [q for b in S["blocks"] for q in b["q"] if q["id"] != "name"]
    print(f"# Графики экспертов: ответили {len(rows)}\n")
    for r in rows:
        a = r["a"]
        print(f"## {a.get('name', 'без имени')} ({r['at']} МСК)")
        for q in qs:
            if answer(q, a):
                print(f"- {q['text']} {answer(q, a)}")
        for k, what in (("voice_days", "голосовые"), ("shoot_days", "съёмка")):
            both = [d for d in a.get(k, []) if d in a.get("off_days", [])]
            if both:
                print(f"- ⚠️ Уточнить: {what} и «не на связи» в один день: {', '.join(both)}")
        days = [WEEK.index(d) for d in a.get("shoot_days", []) if d in WEEK]
        if len(days) > 2:
            print("- ⚠️ Уточнить: для съёмки выбрано больше двух дней")
        elif len(days) == 2 and min(abs(days[0] - days[1]), 7 - abs(days[0] - days[1])) > 2:
            print("- ⚠️ Уточнить: между днями съёмки больше одного дня")
        print()
    path = os.path.join(HERE, "experts.txt")
    if os.path.exists(path) and not args.team:
        names = [x.strip() for x in open(path, encoding="utf-8") if x.strip()]
        wait = [n for n in names if norm(n) not in last]
        print(f"Не ответили {len(wait)} из {len(names)}: {', '.join(wait) or 'никто'}")
        extra = [r["a"].get("name", "без имени") for k, r in last.items() if k not in {norm(n) for n in names}]
        if extra:
            print(f"Нет в списке, сверить имя: {', '.join(extra)}")
    if args.csv:
        with open(args.csv, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(["Эксперт", "Когда ответил (МСК)"] + [q["text"] for q in qs])
            w.writerows([r["a"].get("name", ""), r["at"]] + [answer(q, r["a"]) for q in qs] for r in rows)


if __name__ == "__main__":
    main()
