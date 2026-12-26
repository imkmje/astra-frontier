/** 5.135 안내문의 마지막 마침표: 문장으로 끝났는데 빠져 있으면 채운다 (이름·짧은 상태 표시는 그대로) */
export const endDot = (text: string): string => (/(니다|세요|시오|어요|아요|해요|줍니다)$/.test(text.trimEnd()) ? `${text.trimEnd()}.` : text);
