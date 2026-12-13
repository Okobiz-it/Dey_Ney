import { Router } from 'express';
import overviewRoutes from './analytics.overview.routes';
import sellersRoutes from './analytics.sellers.routes';
import settingsRoutes from './analytics.settings.routes';

const router = Router();

router.use(overviewRoutes);
router.use(sellersRoutes);
router.use(settingsRoutes);

export default router;
