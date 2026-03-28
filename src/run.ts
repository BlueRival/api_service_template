/**
 * Note: this file is intentionally excluded from test coverage. Thus, it must
 * remain completely unchanged from minimally running bootstrap() from main.js.
 *
 * This pattern is used to allow us to properly test the bootstrap file without
 * brittle mocking that breaks dev/test/prod parity.
 */

import { bootstrap } from './main.js';

bootstrap();
