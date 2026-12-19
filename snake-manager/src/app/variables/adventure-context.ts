import { Injectable, inject, signal } from '@angular/core';
import { ConfigurationProblem, checkConfiguration } from '../engine/configuration-check';
import { EngineLoaderService } from '../engine/engine-loader.service';
import { VariableRegistry, buildVariableRegistry } from './variable-registry';
import { TemplateEntry, TemplateRename, collectTemplateEntries } from './template-registry';
import { ConfigurationTools } from '../engine/engine-loader.service';

/**
 * What the editors of one adventure share: provided by EditAdventureComponent, so every editor nested in it injects
 * the one of the adventure being edited.
 */
@Injectable()
export class AdventureContext {
  /** The variables the adventure uses, as last saved. */
  readonly registry = signal(new VariableRegistry([]));
  /** The templates the adventure defines, as last saved. */
  readonly templates = signal<readonly TemplateEntry[]>([]);
  /** The configuration as last loaded or saved (template previews resolve against it). */
  readonly configuration = signal<object>({});

  /** What the game would reject in the configuration, as last checked; empty when the engine cannot check it. */
  readonly problems = signal<readonly ConfigurationProblem[]>([]);
  private readonly loader = inject(EngineLoaderService);
  private checks = 0;

  /** Rebuilds what depends on the configuration, after it is loaded or saved. */
  update(configuration: object): void {
    this.registry.set(buildVariableRegistry(configuration));
    this.templates.set(collectTemplateEntries(configuration));
    this.configuration.set(configuration);
  }

  private renames: TemplateRename[] = [];

  /** Asks to rename a template's uses on the next save (a section saved a renamed template). */
  renameOnSave(rename: TemplateRename): void {
    this.renames.push(rename);
  }

  /** The renames asked since the last save, once. */
  takeRenames(): TemplateRename[] {
    const renames = this.renames;
    this.renames = [];
    return renames;
  }

  /** The engine's resolver and schema, or null without engine 1.3.0 (see EngineLoaderService). */
  tools(): Promise<ConfigurationTools | null> {
    return this.loader.loadConfigurationTools();
  }

  /**
   * Checks the configuration with the engine's resolver and schema (engine 1.3.0 or later), without blocking anything:
   * the problems are shown next to the fields. A later check wins over an earlier one still running.
   */
  async check(configuration: object): Promise<void> {
    const check = ++this.checks;
    const tools = await this.loader.loadConfigurationTools();
    if (check === this.checks) {
      this.problems.set(tools === null ? [] : checkConfiguration(configuration, tools));
    }
  }
}
