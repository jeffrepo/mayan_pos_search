"""Validate addon syntax, assets and each inheritance target against Odoo 18."""

import ast
import os
from pathlib import Path

from lxml import etree


addon = Path(__file__).resolve().parents[1]
odoo = Path(os.environ["ODOO_SOURCE_DIR"])
manifest = ast.literal_eval((addon / "__manifest__.py").read_text())
for asset in manifest["assets"]["point_of_sale._assets_pos"]:
    relative = Path(asset).relative_to("mayan_pos_search")
    assert (addon / relative).is_file(), asset
for path in addon.rglob("*.py"):
    ast.parse(path.read_text(), filename=str(path))

screens = odoo / "addons/point_of_sale/static/src/app/screens/partner_list"
templates = {}
for relative in ("partner_list.xml", "partner_line/partner_line.xml"):
    for template in etree.parse(str(screens / relative)).xpath("//t[@t-name]"):
        templates[template.get("t-name")] = template

extensions = etree.parse(str(addon / "static/src/xml/partner_list.xml"))
count = 0
for extension in extensions.xpath("//t[@t-inherit]"):
    target = templates[extension.get("t-inherit")]
    for xpath in extension.findall("xpath"):
        matches = target.xpath("." + xpath.get("expr"))
        assert len(matches) == 1, (xpath.get("expr"), len(matches))
        count += 1

print(f"OK: manifest, assets, Python, XML and {count} Odoo 18 XPath targets")
