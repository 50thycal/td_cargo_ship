// Which playthrough of the campaign this build is for (docs/design/v3-campaign-v1.md).
// The player plays the whole campaign once, keeps every note, map and Armory
// record under one label, then starts the next pass: bump this one constant
// ('V2') and every play log, note and journal record carries the new label,
// so the passes can be compared. Nothing in the sim reads it.

export const CAMPAIGN_LABEL = 'V1';
