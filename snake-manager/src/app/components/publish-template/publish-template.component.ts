import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';
import { PublicTemplate, PublishPreview, PublishRename } from '../../models/publicTemplate';
import { UserTemplate } from '../../models/userTemplate';
import { AuthService } from '../../services/auth.service';
import { PublicTemplateService, apiMessage } from '../../services/public-template.service';
import { UserTemplateService } from '../../services/user-template.service';
import { asRecord, str } from '../../utils';
import { isGraphicKind, kindLabel } from '../../models/templateLibrary';
import { GraphicViewComponent } from '../graphic-view/graphic-view.component';
import { MenuArtComponent } from '../menu-art/menu-art.component';

/** A public template another one replaces in the body being edited. */
export interface Replacement {
  from: string;
  to: string;
}

type Step =
  | { kind: 'creator' }
  | { kind: 'publicName' }
  | { kind: 'working' }
  | { kind: 'preview'; preview: PublishPreview }
  | { kind: 'replace'; from: string; alternatives: { id: string; name: string; version: number }[] }
  | { kind: 'disableEarlier'; version: number; earlier: PublicTemplate[] };

/**
 * Publishing one saved user template, and its published versions. The dialog asks for what is missing (creator name,
 * public name), shows the version the API would publish (its inner templates and the renames made: the user templates it
 * uses become inner templates of it), publishes it, and offers to disable the earlier versions.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, DatePipe, GraphicViewComponent, RouterLink],
  selector: 'app-publish-template',
  templateUrl: './publish-template.component.html'
})
export class PublishTemplateComponent {
  private readonly publicTemplates = inject(PublicTemplateService);
  private readonly library = inject(UserTemplateService);
  private readonly toastr = inject(ToastrService);
  private readonly auth = inject(AuthService);

  /** The template as saved. */
  readonly template = input.required<UserTemplate>();
  /** True while it has unsaved changes. */
  readonly dirty = input.required<boolean>();
  readonly published = output<UserTemplate>();
  readonly replaced = output<Replacement>();

  readonly isGraphic = isGraphicKind;

  readonly step = signal<Step | null>(null);
  /** Why the current step could not go on. */
  readonly message = signal<string | null>(null);
  readonly versions = signal<readonly PublicTemplate[]>([]);
  /** What the name inputs start with. */
  readonly suggestion = signal('');
  /** True when the saved template is what was published last. */
  readonly unchanged = signal(false);
  private checks = 0;
  private publicName: string | undefined;

  constructor() {
    effect(() => {
      const id = this.template()._id;
      untracked(() => this.loadVersions(id));
    });
    effect(() => {
      const template = this.template();
      untracked(() => void this.checkUnchanged(template));
    });
  }

  /** When it cannot be told, publishing stays offered: the API refuses a repeated version anyway. */
  private async checkUnchanged(template: UserTemplate): Promise<void> {
    const check = ++this.checks;
    this.unchanged.set(false);
    // never published
    if ((template.public_name ?? '') === '') {
      return;
    }
    try {
      const { published } = await firstValueFrom(this.publicTemplates.preview(template._id));
      // a later save asks again
      if (check === this.checks) {
        this.unchanged.set(published);
      }
    } catch {
      // stays offered
    }
  }

  private loadVersions(id: string): void {
    this.publicTemplates.versions(id).subscribe({
      next: versions => this.versions.set(versions),
      error: () => this.toastr.warning('The published versions could not be loaded.')
    });
  }

  setState(version: PublicTemplate, state: 'available' | 'disabled'): void {
    this.publicTemplates.setState(version._id, state).subscribe({
      next: updated => this.versions.update(list => list.map(v => v._id === updated._id ? updated : v)),
      error: (error: unknown) => this.toastr.error(apiMessage(error) ?? 'The state could not be changed.')
    });
  }

  async publish(): Promise<void> {
    // the button is unavailable then; what is published is always the saved template
    if (this.dirty()) {
      return;
    }
    if (!this.template().enabled) {
      this.toastr.info('This template is disabled. Enable it to publish it.');
      return;
    }
    this.message.set(null);
    this.publicName = undefined;
    this.step.set({ kind: 'working' });
    try {
      if (await firstValueFrom(this.publicTemplates.creatorName()) === null) {
        const user = await firstValueFrom(this.auth.user$);
        this.suggestion.set(user?.name ?? '');
        this.step.set({ kind: 'creator' });
        return;
      }
    } catch (error) {
      this.stop(error);
      return;
    }
    await this.askPublicName();
  }

  async chooseCreatorName(name: string): Promise<void> {
    if (name.trim() === '') {
      this.message.set('Choose a creator name.');
      return;
    }
    try {
      await firstValueFrom(this.publicTemplates.createCreatorName(name.trim()));
    } catch (error) {
      this.message.set(apiMessage(error) ?? 'The name could not be saved.');
      return;
    }
    this.message.set(null);
    await this.askPublicName();
  }

  /** The public name is asked on the first publication only. */
  private async askPublicName(): Promise<void> {
    if ((this.template().public_name ?? '') === '') {
      this.suggestion.set(this.template().name);
      this.step.set({ kind: 'publicName' });
    } else {
      await this.showPreview();
    }
  }

  async choosePublicName(name: string): Promise<void> {
    if (name.trim() === '') {
      this.message.set('Choose a public name.');
      return;
    }
    this.publicName = name.trim();
    this.message.set(null);
    await this.showPreview();
  }

  /** Shows what would be published, before publishing it. */
  private async showPreview(): Promise<void> {
    this.step.set({ kind: 'working' });
    try {
      const preview = await firstValueFrom(this.publicTemplates.preview(this.template()._id));
      if (preview.published) {
        this.unchanged.set(true);
        this.step.set(null);
        this.toastr.info('No changes since the last published version.');
        return;
      }
      this.step.set({ kind: 'preview', preview });
    } catch (error) {
      this.stop(error);
    }
  }

  /** A rename in words: `"b1" of "B" becomes "B__b1"`. */
  renameText(rename: PublishRename): string {
    return rename.inner === null
      ? `"${rename.template}" becomes "${rename.name}"`
      : `"${rename.inner}" of "${rename.template}" becomes "${rename.name}"`;
  }

  /** The name and type of an inner template of the version to publish. */
  innerText(entry: Record<string, unknown>): string {
    const kind = str(asRecord(entry['_editor'])['kind']);
    return `"${str(entry['template_name']) ?? ''}"${kind === null ? '' : ' (' + kindLabel(kind) + ')'}`;
  }

  async confirmPublish(): Promise<void> {
    this.step.set({ kind: 'working' });
    try {
      // the saved state, as the API has it now: the hash proves what was previewed is what is published
      const template = await firstValueFrom(this.library.get(this.template()._id));
      const response = await firstValueFrom(this.publicTemplates.publish(template._id,
        { source_hash: template.template_hash ?? '', ...(this.publicName !== undefined && { public_name: this.publicName }) }));
      this.published.emit(response.user_template);
      await this.offerToDisable(response.public_template);
    } catch (error) {
      this.stop(error);
    }
  }

  private async offerToDisable(published: PublicTemplate): Promise<void> {
    const versions = await firstValueFrom(this.publicTemplates.versions(this.template()._id));
    this.versions.set(versions);
    this.toastr.success(`Version ${published.template_version} published.`);
    const earlier = versions.filter(v => v._id !== published._id && v.state === 'available');
    this.step.set(earlier.length === 0 ? null : { kind: 'disableEarlier', version: published.template_version, earlier });
  }

  disableEarlier(earlier: readonly PublicTemplate[]): void {
    earlier.forEach(version => this.setState(version, 'disabled'));
    this.close();
  }

  /** Shows why publishing stopped, going back to the step that can fix it. */
  private stop(error: unknown): void {
    if (this.offerReplacement(error)) {
      return;
    }
    const code = error instanceof HttpErrorResponse ? str(asRecord(error.error)['code']) : null;
    const message = apiMessage(error) ?? (error instanceof Error && !(error instanceof HttpErrorResponse)
      ? error.message : 'The template could not be published.');
    if (code === 'public_name_taken') {
      this.message.set(message);
      this.step.set({ kind: 'publicName' });
      return;
    }
    this.step.set(null);
    this.toastr.error(message, 'Not published');
  }

  /**
   * For a save or a publication refused because of a disabled public template: offers its other available versions.
   * False for any other failure.
   */
  offerReplacement(error: unknown): boolean {
    const body = error instanceof HttpErrorResponse ? asRecord(error.error) : {};
    const from = str(body['id']);
    if (body['code'] !== 'dependency_disabled' || from === null || !Array.isArray(body['alternatives'])) {
      return false;
    }
    this.message.set(str(body['message']));
    this.step.set({ kind: 'replace', from, alternatives: body['alternatives'] as { id: string; name: string; version: number }[] });
    return true;
  }

  replace(from: string, to: string): void {
    this.replaced.emit({ from, to });
    this.close();
  }

  close(): void {
    this.step.set(null);
    this.message.set(null);
  }
}
