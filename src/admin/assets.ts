import { BASE_STYLES } from '../shared/styles.ts';
import { ADMIN_THEME } from './styles.ts';
import { CMS_THEME } from './theme.ts';
import { PRODUCT_ADMIN_STYLES } from './product-styles.ts';

export const ADMIN_STYLES = `${BASE_STYLES}.admin-shell{display:grid}${ADMIN_THEME}${CMS_THEME}${PRODUCT_ADMIN_STYLES}
.admin-main .panel.cms-update{display:grid;gap:16px;margin-bottom:20px}
.admin-main .cms-update :is(h2,p,code){margin:0}
.admin-main .panel.cms-update :is(p,code,.button,a){font-size:14px;line-height:1.55}
.admin-main .cms-update code{overflow-wrap:anywhere;white-space:normal}
.admin-main .cms-update>div{display:flex;gap:12px;flex-wrap:wrap}
`;
