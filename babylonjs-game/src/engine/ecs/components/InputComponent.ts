import type { Component } from '../core/Component.js';

export interface InputMapping
{
	horizontal	?: { negative: string | string[]; positive: string | string[] };
	vertical	?: { negative: string | string[]; positive: string | string[] };

	action1		?: string;
	action2		?: string;
}

export class InputComponent implements Component
{
	private			axisValues	: Map<string, number> = new Map();

	public readonly	type		: string = 'Input';

	public			enabled		: boolean = true;
	public			mapping		: InputMapping;

	constructor(mapping: InputMapping)
	{
		this.mapping = mapping;
	}

	public setAxis		(axisName: string, value: number): void
	{
				this.axisValues.set(axisName, value);
	}

	public getAxis		(axisName: string): number
	{
		return	this.axisValues.get(axisName) ?? 0;
	}

	public setEnabled	(enabled: boolean): void
	{
		this.enabled = enabled;
	}
}
