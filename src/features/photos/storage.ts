import dayjs from "dayjs";
import { Directory, File, Paths } from "expo-file-system";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { v4 as uuidv4 } from "uuid";
import { Platform } from "react-native";
import { createStructuredError } from "@/lib/errors";
import type { LogPhoto, PhotoSourceKind } from "@/types";

/** Most photos one entry holds. Pickers get the remaining count as limit. */
export const MAX_PHOTOS_PER_ENTRY = 10;

/**
 * Longest edge in pixels of an imported photo. Larger photos are scaled
 * down. 1600 still exceeds the full-screen width of every iPhone (max 1320).
 * Measured on 10 real 12 MP photos: average 398 KB at 1600 and 0.75,
 * 672 KB at 2048 and 0.82.
 */
export const MAX_PHOTO_EDGE = 1600;

/** JPEG quality of imported photos, from 0 to 1. */
export const PHOTO_JPEG_QUALITY = 0.75;

const DIRECTORY_NAME = "photos";

const getCause = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

/**
 * Directory that holds every photo file: `<document>/photos/`.
 *
 * May not exist yet. {@link importPhoto} creates it on first write.
 */
export const getPhotosDirectory = () =>
  new Directory(Paths.document, DIRECTORY_NAME);

/**
 * File of a stored photo. Resolve at render time: the document directory
 * path changes between iOS installs and updates, so entries store
 * `fileName` only. The file can be missing, for example after an import
 * from a backup made on another device.
 */
export const getPhotoFile = ({ fileName }: Pick<LogPhoto, "fileName">) =>
  new File(getPhotosDirectory(), fileName);

/**
 * File names referenced by entries. Use as input of
 * {@link deleteUnreferencedPhotos}.
 */
export const getReferencedFileNames = ({
  items,
}: {
  items: { photos?: LogPhoto[] }[];
}) => {
  const fileNames = new Set<string>();
  for (const item of items) {
    for (const photo of item.photos ?? []) {
      fileNames.add(photo.fileName);
    }
  }
  return fileNames;
};

const createDirectory = () => {
  const directory = getPhotosDirectory();
  try {
    directory.create({ idempotent: true, intermediates: true });
  } catch (error) {
    throw createStructuredError({
      status: "photo_directory_failed",
      message: "Photos directory could not be created",
      why: `Creating the photos directory failed: ${getCause(error)}`,
      fix: "Free up device storage, then add the photo again",
    });
  }
  return directory;
};

/**
 * Copies a picked image into the photos directory as JPEG and returns its
 * entry reference. Decodes the image at most {@link MAX_PHOTO_EDGE} on the
 * longest edge; smaller images keep their size. Runs natively off the JS
 * thread.
 *
 * The file exists before any entry references it. Draft photos that are
 * never saved stay until {@link deleteUnreferencedPhotos} runs.
 *
 * @returns The stored photo. Rejects with a structured error, status
 *   `photo_directory_failed` or `photo_import_failed`.
 */
export const importPhoto = async ({
  uri,
  source,
  libraryId,
}: {
  uri: string;
  source: PhotoSourceKind;
  /** Library asset id, when known. */
  libraryId?: string;
}): Promise<LogPhoto> => {
  const directory = createDirectory();
  const id = uuidv4();
  const fileName = `${id}.jpg`;

  try {
    // Decodes at most MAX_PHOTO_EDGE on the longest edge: iOS ImageIO
    // thumbnail decoding, Android Glide downsampling. Decoding the original
    // first (24 MP and more on recent iPhones) took about 96 MB per photo,
    // and the manipulator kept up to 2 of them alive until garbage
    // collection. Smaller images keep their size.
    // https://docs.expo.dev/versions/latest/sdk/image/#loadasyncsource-options
    const decoded = await Image.loadAsync(uri, {
      maxWidth: MAX_PHOTO_EDGE,
      maxHeight: MAX_PHOTO_EDGE,
    });
    const context = ImageManipulator.manipulate(decoded);
    const image = await context.renderAsync();
    const result = await image.saveAsync({
      compress: PHOTO_JPEG_QUALITY,
      format: SaveFormat.JPEG,
    });
    // Frees native image memory now instead of at garbage collection.
    context.release();
    image.release();
    decoded.release();
    // `Image.loadAsync` stores a copy of the original in the expo-image disk
    // cache. Photos are the only expo-image content, and their tiles use the
    // memory cache, so the copy only takes space.
    await Image.clearDiskCache();

    // Move, not copy: the manipulator writes to the cache directory, and a
    // copy would leave a second file there.
    await new File(result.uri).move(new File(directory, fileName));

    const photo: LogPhoto = {
      id,
      fileName,
      width: result.width,
      height: result.height,
      createdAt: dayjs().toISOString(),
      source,
    };
    if (libraryId !== undefined) {
      photo.libraryId = libraryId;
    }
    return photo;
  } catch (error) {
    throw createStructuredError({
      status: "photo_import_failed",
      message: "Photo could not be added",
      why: `Converting or storing the picked image failed: ${getCause(error)}`,
      fix: "Pick the photo again, or pick another photo",
    });
  }
};

/**
 * Deletes every file in the photos directory that no entry references.
 *
 * One cleanup for every path that drops a photo: entry delete, photo
 * removed in edit, cancel after adding, and reset. Never after a data
 * import: the import replaces all entries, so a sweep would delete the
 * files of every entry missing from the backup, for good. Callers pass
 * file names of stored entries only after storage loaded. A failed load
 * must never lead to a sweep, or it deletes every photo.
 *
 * Never run while a draft holds imported photos that are not saved yet:
 * the sweep deletes them.
 *
 * @returns Number of deleted files. Throws a structured error, status
 *   `photo_sweep_failed`, when the directory cannot be read or a file
 *   cannot be deleted.
 */
export const deleteUnreferencedPhotos = ({
  referencedFileNames,
}: {
  referencedFileNames: Set<string>;
}): number => {
  // Browser storage has no native photo files to sweep.
  if (Platform.OS === "web") {
    return 0;
  }
  try {
    const directory = getPhotosDirectory();
    if (!directory.exists) {
      return 0;
    }
    let deletedCount = 0;
    for (const entry of directory.list()) {
      if (entry instanceof File && !referencedFileNames.has(entry.name)) {
        entry.delete();
        deletedCount += 1;
      }
    }
    return deletedCount;
  } catch (error) {
    throw createStructuredError({
      status: "photo_sweep_failed",
      message: "Unused photo files could not be deleted",
      why: `Listing or deleting files in the photos directory failed: ${getCause(error)}`,
      fix: "Restart Pixy. The cleanup runs again after entries load",
    });
  }
};
