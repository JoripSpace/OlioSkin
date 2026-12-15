import { BASE_STYLES } from '../shared/styles.ts';
import { ADMIN_THEME } from './styles.ts';
import { CMS_THEME } from './theme.ts';
import { PRODUCT_ADMIN_STYLES } from './product-styles.ts';

export const ADMIN_STYLES = `${BASE_STYLES}.admin-shell{display:grid}${ADMIN_THEME}${CMS_THEME}${PRODUCT_ADMIN_STYLES}`;
