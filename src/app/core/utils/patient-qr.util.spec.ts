import { buildPatientCardUrl, getBackendOrigin } from './patient-qr.util';
import { fhirPatientToProfile } from './fhir-patient.mapper';

describe('patient-qr & fhir-patient.mapper', () => {
  it('builds public emergency card URL from qrSecureToken', () => {
    expect(buildPatientCardUrl()).toBeNull();
    expect(buildPatientCardUrl('   ')).toBeNull();
    expect(buildPatientCardUrl('abc 123/xyz')).toBe(`${getBackendOrigin()}/patient/sync/abc%20123%2Fxyz`);
  });

  it('extracts qrSecureToken and photo[] from FhirPatient with fallback preservation', () => {
    const profile = fhirPatientToProfile(
      {
        resourceType: 'Patient',
        id: '15',
        photo: [{ contentType: 'image/png', data: 'iVBORw0KGgo=' }],
        extension: [{ url: 'urn:bestclinic:ext:qrToken', valueString: 'tok-999' }],
      },
      '15',
    );
    expect(profile.avatarUrl).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(profile.qrSecureToken).toBe('tok-999');

    const preserved = fhirPatientToProfile(
      { resourceType: 'Patient', id: '15' },
      '15',
      'data:image/jpeg;base64,LOCAL',
      'tok-local',
    );
    expect(preserved.avatarUrl).toBe('data:image/jpeg;base64,LOCAL');
    expect(preserved.qrSecureToken).toBe('tok-local');
  });
});
