/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { ResPartner } from "@point_of_sale/app/models/res_partner";

patch(ResPartner.prototype, {
    get searchString() {
        // Zero is the unset value of mayangolf's Integer field.
        return [super.searchString, this.codigo_socio || ""].filter(Boolean).join(" ");
    },
});
