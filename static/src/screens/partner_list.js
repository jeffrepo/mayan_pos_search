/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { PartnerList } from "@point_of_sale/app/screens/partner_list/partner_list";

patch(PartnerList.prototype, {
    async getNewPartners() {
        const query = (this.state.query || "").trim();
        if (!query) {
            return super.getNewPartners(...arguments);
        }

        // Odoo 18 has no separate hook for this domain. Preserve its standard
        // fields, phone extensions, data service and Search more pagination.
        const searchFields = [
            "name",
            "parent_name",
            ...(this.getPhoneSearchTerms?.() || ["phone", "mobile"]),
            "email",
            "barcode",
            "street",
            "zip",
            "city",
            "state_id",
            "country_id",
            "vat",
        ];
        const domain = [
            ...Array(searchFields.length).fill("|"),
            ...searchFields.map((field) => [field, "ilike", query]),
            "&",
            ["codigo_socio", "!=", 0],
            // Odoo casts Integer fields to text for ilike, allowing partial codes.
            ["codigo_socio", "ilike", query],
        ];
        return this.pos.data.searchRead("res.partner", domain, [], {
            limit: 30,
            offset: this.state.currentOffset,
        });
    },
});
