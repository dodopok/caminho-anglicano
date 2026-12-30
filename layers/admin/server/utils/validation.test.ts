import { describe, it, expect } from 'vitest'
import { ChurchSubmissionSchema } from './validation'

describe('validation utils', () => {
  describe('ChurchSubmissionSchema', () => {
    it('should validate a valid church submission', () => {
      const validData = {
        name: 'Igreja Anglicana Test',
        address: 'Rua Test, 123 - Bairro Test',
        jurisdiction: 'IEAB',
        responsibleEmail: 'test@example.com',
        schedules: 'Domingos às 10h',
        description: 'Uma igreja teste',
        pastors: 'Pe. João Silva',
        website: 'https://example.com',
        instagram: 'https://instagram.com/test',
        youtube: 'https://youtube.com/test',
        spotify: 'https://spotify.com/test',
      }

      const result = ChurchSubmissionSchema.safeParse(validData)
      expect(result.success).toBe(true)
    })

    it('should reject name too short', () => {
      const invalidData = {
        name: 'AB',
        address: 'Rua Test, 123',
        jurisdiction: 'IEAB',
        responsibleEmail: 'test@example.com',
      }

      const result = ChurchSubmissionSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
    })

    it('should reject invalid email', () => {
      const invalidData = {
        name: 'Igreja Test',
        address: 'Rua Test, 123',
        jurisdiction: 'IEAB',
        responsibleEmail: 'invalid-email',
      }

      const result = ChurchSubmissionSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
    })

    it('should accept null/undefined for optional fields', () => {
      const validData = {
        name: 'Igreja Test',
        address: 'Rua Test, 123',
        jurisdiction: 'IEAB',
        responsibleEmail: 'test@example.com',
        schedules: null,
        description: undefined,
        pastors: null,
      }

      const result = ChurchSubmissionSchema.safeParse(validData)
      expect(result.success).toBe(true)
    })

    it('should trim whitespace from strings', () => {
      const data = {
        name: '  Igreja Test  ',
        address: '  Rua Test, 123  ',
        jurisdiction: '  IEAB  ',
        responsibleEmail: 'test@example.com',
      }

      const result = ChurchSubmissionSchema.safeParse(data)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.name).toBe('Igreja Test')
        expect(result.data.address).toBe('Rua Test, 123')
        expect(result.data.jurisdiction).toBe('IEAB')
      }
    })
  })
})
