import { Injectable } from '@nestjs/common';
import { posix } from 'node:path';
import { locatorSchema, Locator, parseJson, refSchema } from './runtime.schema';
import { NyxResourceStore } from './resource-store.service';

@Injectable()
export class NyxBootstrapService {
  constructor(private readonly store: NyxResourceStore) {}
  async locate(): Promise<Locator> {
    const configured = process.env.NYX_BOOTSTRAP_PATH;
    if (!configured) throw new Error('NYX_BOOTSTRAP_PATH_NOT_CONFIGURED');
    const area = process.env.NYX_INIT_AREA || 'MAIN';
    const ref = this.configuredPath(configured, area);
    if (!ref) throw new Error('BOOTSTRAP_CONFIG_INVALID');

    // Only the operator-configured path is authoritative. Never search for an
    // older locator or select a bundle by filename after a failed lookup.
    let text: string | undefined;
    try { text = await this.store.optionalRead(ref, 64 * 1024); }
    catch { throw new Error('BOOTSTRAP_READ_FAILED'); }
    if (text === undefined) throw new Error('BOOTSTRAP_PATH_NOT_FOUND');
    let parsed: unknown;
    try { parsed = parseJson(text); }
    catch { throw new Error('BOOTSTRAP_JSON_INVALID'); }
    const result = locatorSchema.safeParse(parsed);
    if (!result.success) throw new Error('BOOTSTRAP_SCHEMA_INVALID');
    const located = result.data;
    const normal = located.paths.normal ?? this.configuredPath(process.env.NYX_NORMAL_PATHS_PATH, area);
    const deep = located.paths.deep ?? this.configuredPath(process.env.NYX_DEEP_PATHS_PATH, area) ?? (normal && /n_paths\.json$/i.test(normal.path) ? { ...normal, path: normal.path.replace(/n_paths\.json$/i, 'd_paths.json') } : undefined);
    const humanCli = located.humanCli ?? this.configuredPath(process.env.NYX_CLI_MIRROR_PATH, area) ?? { area, path: posix.join(posix.dirname(ref.path), 'nyxcli.md') };
    return locatorSchema.parse({
      ...located, humanCli,
      paths: { ...located.paths, ...(normal ? { normal } : {}), ...(deep ? { deep } : {}) },
    });
  }
  private configuredPath(value: string | undefined, area: string) {
    if (!value) return undefined;
    // MAIN now exposes the undecorated root; normalize only legacy configured paths.
    const path = area === 'MAIN' && value.startsWith('🪼👁️📡YaRoute/') ? value.slice('🪼👁️📡'.length) : value;
    if (path.startsWith('/') || path.endsWith('/') || /[\\\x00-\x1f]/.test(path) || path.split('/').some(part => part === '..' || part === '.')) throw new Error('BOOTSTRAP_CONFIG_INVALID');
    const result = refSchema.safeParse({ area, path });
    if (!result.success) throw new Error('BOOTSTRAP_CONFIG_INVALID');
    return result.data;
  }
}
