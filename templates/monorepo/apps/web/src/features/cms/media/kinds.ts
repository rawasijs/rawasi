/** Whether a file of the library plays. */
export const isFilm = (file: { mime: string }) => file.mime.startsWith('video/');
