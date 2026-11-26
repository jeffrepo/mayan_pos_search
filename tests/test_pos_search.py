from odoo.tests import TransactionCase, tagged


@tagged("post_install", "-at_install")
class TestPosSearch(TransactionCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.partners = cls.env["res.partner"].create([
            {"name": "Mayan search socio", "codigo_socio": 91836},
            {"name": "Mayan search sin código", "codigo_socio": 0},
        ])

    def test_partner_payload_includes_code_once(self):
        fields = self.env["res.partner"]._load_pos_data_fields(False)
        self.assertEqual(fields.count("codigo_socio"), 1)
        data = self.partners[0].read(fields)[0]
        self.assertEqual(data["codigo_socio"], 91836)

    def test_integer_code_supports_partial_search(self):
        for query in ("91836", "183", "836"):
            found = self.env["res.partner"].search([
                ("id", "in", self.partners.ids),
                ("codigo_socio", "!=", 0),
                ("codigo_socio", "ilike", query),
            ])
            self.assertEqual(found, self.partners[0])

    def test_unset_code_does_not_match_zero(self):
        found = self.env["res.partner"].search([
            ("id", "in", self.partners.ids),
            ("codigo_socio", "!=", 0),
            ("codigo_socio", "ilike", "0"),
        ])
        self.assertFalse(found)

    def test_name_or_code_domain(self):
        for query in ("socio", "91836"):
            found = self.env["res.partner"].search([
                ("id", "in", self.partners.ids),
                "|", ("name", "ilike", query),
                "&", ("codigo_socio", "!=", 0), ("codigo_socio", "ilike", query),
            ])
            self.assertEqual(found, self.partners[0])
