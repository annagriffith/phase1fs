import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { RegisterPage } from './register.page';
import { createApiMock, configurePage } from '../../test-helpers';

function createPage() {
  const api = { register: () => { throw new Error('API should not be called for invalid input'); } } as never;
  const router = { navigate: () => Promise.resolve(true) } as never;
  return new RegisterPage(api, router);
}

describe('RegisterPage validation', () => {
  it('shows a validation message for an invalid age', () => {
    const page = createPage();
    page.firstName = 'Test';
    page.lastName = 'User';
    page.email = 'test@example.com';
    page.dateOfBirth = '2030-01-01';
    page.password = 'password123';
    page.register();
    expect(page.message()).toContain('date of birth');
  });

  it('shows a validation message for a weak password', () => {
    const page = createPage();
    page.firstName = 'Test';
    page.lastName = 'User';
    page.email = 'test@example.com';
    page.dateOfBirth = '2000-01-01';
    page.password = 'short';
    page.register();
    expect(page.message()).toContain('Password must be between 8 and 128 characters');
  });
});

describe('RegisterPage behavior', () => {
  let fixture: ComponentFixture<RegisterPage>;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let router: Router;

  beforeEach(async () => {
    api = createApiMock({ register: vi.fn(() => of({ id: 8 })) }) as Record<string, ReturnType<typeof vi.fn>>;
    const dependencies = await configurePage(RegisterPage, api);
    router = dependencies.router;
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(RegisterPage);
    fixture.detectChanges();
  });

  it('renders all required registration controls', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('form.register-form')).toBeTruthy();
    expect(element.querySelectorAll('input[required]')).toHaveLength(5);
    expect(element.querySelector('button[type="submit"]')?.textContent).toContain('Create Account');
  });

  it('shows a duplicate-account error from the API', () => {
    api['register'].mockReturnValue(throwError(() => ({ error: { message: 'Email address is already registered.' } })));
    fillRegistrationForm(fixture);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.alert')?.textContent).toContain('Email address is already registered.');
  });

  it('submits normalized details and navigates to login after registration', () => {
    fillRegistrationForm(fixture);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    expect(api['register']).toHaveBeenCalledWith({
      firstName: 'Ari', lastName: 'Lee', email: 'ari@example.com', dateOfBirth: '2000-01-01', password: 'strong-password',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
    expect(fixture.componentInstance.message()).toBe('Registration successful.');
  });
});

function fillRegistrationForm(fixture: ComponentFixture<RegisterPage>): void {
  const element = fixture.nativeElement as HTMLElement;
  const values: Record<string, string> = {
    firstName: ' Ari ',
    lastName: ' Lee ',
    email: ' ARI@EXAMPLE.COM ',
    dateOfBirth: '2000-01-01',
    password: 'strong-password',
  };
  for (const [name, value] of Object.entries(values)) {
    const input = element.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }
}
