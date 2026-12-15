// Shared classic React JSX bindings for the hosted and exported players.
// Keeping one local binding avoids repeated runtime lookups in the single-file bundle.
import { createElement, Fragment } from "react";
export const playerElement = createElement;
export const playerFragment = Fragment;
