from odoo import api, models


class ResPartner(models.Model):
    _inherit = "res.partner"

    @api.model
    def _load_pos_data_fields(self, config_id):
        # mayangolf already adds the field in some releases. Keep it only once.
        return list(dict.fromkeys([
            *super()._load_pos_data_fields(config_id),
            "codigo_socio",
        ]))
