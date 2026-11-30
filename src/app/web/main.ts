// Punto de entrada del frontend. Solo arranca las pantallas de cada funcionalidad;
// la lógica de cada una vive en su propia carpeta (src/listings, src/bookings…).
import { startListingView } from '../../listings/listing.view.ts';

startListingView();
