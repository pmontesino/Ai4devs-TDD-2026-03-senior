/**
 * Tests unitarios Jest — Inserción de candidatos
 * Feature: 001-jest-candidate-insert-tests
 *
 * Suite 1: Validación de datos del formulario (US1)
 * Suite 2: Persistencia en base de datos (US2)
 */

// ------------------------------------------------------------
// T004: Mock manual de la capa de persistencia (PrismaClient)
// Variables con prefijo 'mock' son soportadas por el hoisting
// de Jest/ts-jest sin necesidad de dependencias adicionales.
// ------------------------------------------------------------
const mockCandidateCreate = jest.fn();
const mockCandidateUpdate = jest.fn();
const mockEducationCreate = jest.fn();
const mockWorkExperienceCreate = jest.fn();
const mockResumeCreate = jest.fn();

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    candidate: { create: mockCandidateCreate, update: mockCandidateUpdate },
    education: { create: mockEducationCreate, update: jest.fn() },
    workExperience: { create: mockWorkExperienceCreate, update: jest.fn() },
    resume: { create: mockResumeCreate },
  })),
  // Namespace Prisma — necesario porque Candidate.ts usa Prisma.PrismaClientInitializationError
  Prisma: {
    PrismaClientInitializationError: class PrismaClientInitializationError extends Error {},
  },
}));

// ------------------------------------------------------------
// Imports del código de producción (no se modifica ninguno)
// ------------------------------------------------------------
import { addCandidate } from '../application/services/candidateService';
import { validateCandidateData } from '../application/validator';

// ------------------------------------------------------------
// T005: Fixtures y factories reutilizables
// ------------------------------------------------------------

/** Candidato con datos mínimos válidos */
const candidatoValido = {
  firstName: 'Juan',
  lastName: 'García',
  email: 'juan.garcia@test.com',
};

/** Candidato válido con una entrada de educación */
const candidatoConEducacion = {
  ...candidatoValido,
  educations: [
    {
      institution: 'Universidad de Madrid',
      title: 'Ingeniería Informática',
      startDate: '2015-09-01',
    },
  ],
};

/** Candidato válido con experiencia laboral (usado en T014) */
const candidatoConExperiencia = {
  ...candidatoValido,
  workExperiences: [
    {
      company: 'ACME Corp',
      position: 'Desarrollador Backend',
      startDate: '2020-01-01',
    },
  ],
};

// ============================================================
// Suite 1 — Validación de datos del formulario (US1)
// ============================================================
describe('addCandidate — validación de datos del formulario', () => {
  // T006: Limpiar mocks y estado entre casos
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // T007 + T009 + T010: test.each paramétrico para campos inválidos
  // Cubre: nombre vacío, email inválido, teléfono inválido, educación sin institution
  it.each([
    [
      'firstName vacío',
      { firstName: '', lastName: 'García', email: 'juan@test.com' },
      'Invalid name',
    ],
    [
      'email con formato incorrecto',
      { firstName: 'Juan', lastName: 'García', email: 'no-es-email' },
      'Invalid email',
    ],
    [
      'teléfono que no empieza por 6/7/9',
      { firstName: 'Juan', lastName: 'García', email: 'j@test.com', phone: '12345678' },
      'Invalid phone',
    ],
    [
      'educación sin campo institution',
      {
        firstName: 'Juan',
        lastName: 'García',
        email: 'j@test.com',
        educations: [{ institution: '', title: 'CS', startDate: '2020-01-01' }],
      },
      'Invalid institution',
    ],
  ])(
    'addCandidate con %s lanza error con mensaje esperado',
    async (_descripcion, candidateData, errorEsperado) => {
      // Arrange — datos proporcionados por it.each

      // Act
      const resultado = addCandidate(candidateData);

      // Assert — el mensaje de error contiene el texto esperado (T010)
      await expect(resultado).rejects.toThrow(errorEsperado);
    },
  );

  // T008: datos mínimos válidos no lanzan error en validateCandidateData
  it('validateCandidateData_datosMinimoValidos_noLanzaError', () => {
    // Arrange
    const datos = { firstName: 'Juan', lastName: 'García', email: 'juan@test.com' };

    // Act & Assert
    expect(() => validateCandidateData(datos)).not.toThrow();
  });

  // T021: caso límite — firstName con un solo espacio (longitud < 2 → Invalid name)
  it('addCandidate_firstNameEspacioSimple_lanzaInvalidName', async () => {
    // Arrange — un único espacio tiene longitud 1, menor que el mínimo de 2
    const datos = { firstName: ' ', lastName: 'García', email: 'juan@test.com' };

    // Act
    const resultado = addCandidate(datos);

    // Assert
    await expect(resultado).rejects.toThrow('Invalid name');
  });

  // T022: caso límite — addCandidate con null lanza error
  it('addCandidate_argumentoNull_lanzaError', async () => {
    // Arrange — candidateData es null

    // Act
    const resultado = addCandidate(null);

    // Assert — cualquier error es válido (TypeError al acceder a null.id)
    await expect(resultado).rejects.toThrow();
  });

  // T022: caso límite — addCandidate con undefined lanza error
  it('addCandidate_argumentoUndefined_lanzaError', async () => {
    // Arrange — candidateData es undefined

    // Act
    const resultado = addCandidate(undefined);

    // Assert
    await expect(resultado).rejects.toThrow();
  });
});

// ============================================================
// Suite 2 — Persistencia en base de datos (US2)
// ============================================================
describe('addCandidate — persistencia en base de datos', () => {
  // T006: Limpiar mocks y estado entre casos
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // T011: candidato válido es guardado y la función retorna el objeto con id
  it('addCandidate_candidatoValido_retornaObjetoConId', async () => {
    // Arrange
    const candidatoGuardado = { id: 1, ...candidatoValido };
    mockCandidateCreate.mockResolvedValueOnce(candidatoGuardado);

    // Act
    const resultado = await addCandidate(candidatoValido);

    // Assert
    expect(resultado).toHaveProperty('id', 1);
    // T015: verifica que la capa de persistencia fue invocada (sin acceso real a DB)
    expect(mockCandidateCreate).toHaveBeenCalledTimes(1);
  });

  // T012: la educación es persistida con el candidateId del candidato creado
  it('addCandidate_candidatoConEducacion_persisteEducacionConCandidateId', async () => {
    // Arrange
    const candidatoGuardado = { id: 42, ...candidatoValido };
    mockCandidateCreate.mockResolvedValueOnce(candidatoGuardado);

    // Act
    await addCandidate(candidatoConEducacion);

    // Assert — educación creada con el candidateId correcto (T015)
    expect(mockEducationCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ candidateId: 42 }),
      }),
    );
  });

  // T013: email duplicado (código Prisma P2002) → mensaje de error específico
  it('addCandidate_emailDuplicado_lanzaMensajeEmailExistente', async () => {
    // Arrange — Prisma lanza error con código P2002
    const errorP2002 = Object.assign(new Error('Unique constraint failed on fields: (email)'), {
      code: 'P2002',
    });
    mockCandidateCreate.mockRejectedValueOnce(errorP2002);

    // Act
    const resultado = addCandidate(candidatoValido);

    // Assert
    await expect(resultado).rejects.toThrow('The email already exists in the database');
  });

  // T014: error inesperado de Prisma se propaga sin transformación
  it('addCandidate_errorInesperadoPrisma_propagaErrorOriginal', async () => {
    // Arrange — Prisma lanza error sin código P2002
    const errorConexion = new Error('Connection timeout');
    mockCandidateCreate.mockRejectedValueOnce(errorConexion);

    // Act
    const resultado = addCandidate(candidatoConExperiencia);

    // Assert — el error original se propaga tal cual (sin envoltura adicional)
    await expect(resultado).rejects.toThrow('Connection timeout');
  });
});
