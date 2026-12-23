import { Router } from 'express';
import publicProductRoutes from './product.public.routes';
import publicSubmitRoutes from './product.submit.routes';
import manageProductRoutes from './product.manage.routes';
import adminProductRoutes from './product.admin.routes';

export { activePublicFilter, cleanupExpiredProducts } from './product.helpers';

const router = Router();

router.use(publicProductRoutes);
router.use(publicSubmitRoutes);
router.use(manageProductRoutes);
router.use(adminProductRoutes);

export default router;
