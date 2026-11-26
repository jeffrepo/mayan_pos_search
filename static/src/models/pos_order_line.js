/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { PosOrderline } from "@point_of_sale/app/models/pos_order_line";
import { withInternalReference } from "@mayan_pos_search/utils/product_name";

patch(PosOrderline.prototype, {
    get_full_product_name() {
        return withInternalReference(
            super.get_full_product_name(...arguments),
            this.product_id?.default_code
        );
    },
});
