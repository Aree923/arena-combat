import { createForgedModel, loadForged } from '../../src/models/forgedModel.js';
export const createRemasteredModel = async () => createForgedModel(await loadForged('alder', '/models/'));
