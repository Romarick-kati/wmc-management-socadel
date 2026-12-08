"""Text key check: every key used in the code must exist in the French AND the English dictionary.
Also checks the step titles and field labels of the step definitions. Usage: python check_text_keys.py (from documentation/)."""
import glob, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend", "src")
src = "".join(open(f, encoding="utf-8").read() for f in glob.glob(os.path.join(ROOT, "**", "*.ts*"), recursive=True) if "translations" not in f)
used = set(re.findall(r"\bt\(\s*['\"`]([a-zA-Z0-9_.]+)['\"`]", src)) | set(re.findall(r"'(srv\.[a-zA-Z]+)'", src))
steps = open(os.path.join(ROOT, "lib", "steps.ts"), encoding="utf-8").read()
used |= {f"s.{k}" for k in re.findall(r"key: '([a-z_0-9]+)', no:", steps)}
used |= {f"f.{f}" for f in set(re.findall(r"\b(?:T|B|DT|NUM)\('([a-z_0-9]+)'", steps)) | set(re.findall(r"name: '([a-z_0-9]+)'", steps))}
t = open(os.path.join(ROOT, "i18n", "translations.ts"), encoding="utf-8").read()
def keys(lang):
    a = t.index(f"export const {lang} = {{"); end = t.index("} as const;", a)
    return set(re.findall(r'\n\s*"([^"]+)":', t[a:end]))
fr, en = keys("fr"), keys("en")
miss_fr = sorted(k for k in used if k not in fr); miss_en = sorted(k for k in used if k not in en)
print(f"keys checked: {len(used)}")
print("missing in French:", miss_fr if miss_fr else "none")
print("missing in English:", miss_en if miss_en else "none")
sys.exit(1 if (miss_fr or miss_en) else 0)
