import type { GalleryLabels } from "./Gallery";

/** Labels from the message catalogue, built on the server and passed to the gallery components. */
export function galleryLabels(t: { product: { viewAllPhotos: string; photoOf: string; previousPhoto: string; nextPhoto: string; photos: string }; common: { close: string }; site: { noImage: string } }): GalleryLabels {
  return {
    viewAll: t.product.viewAllPhotos,
    photoOf: t.product.photoOf,
    previous: t.product.previousPhoto,
    next: t.product.nextPhoto,
    close: t.common.close,
    noImage: t.site.noImage,
    photos: t.product.photos,
  };
}
