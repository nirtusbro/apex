import * as THREE from 'three';
export const MAX_SPEED = 1.5;

function lerpAngle( a, b, t ) {

	let diff = b - a;
	while ( diff > Math.PI ) diff -= Math.PI * 2;
	while ( diff < -Math.PI ) diff += Math.PI * 2;
	return a + diff * t;

}

export class Vehicle {

	constructor() {

		this.linearSpeed = 0;
		this.angularSpeed = 0;
		this.acceleration = 0;
		this.container = new THREE.Group();
		this.bodyNode = null;
		this.wheels = [];
		this.wheelFL = null;
		this.wheelFR = null;
		this.wheelBL = null;
		this.wheelBR = null;

		this.inputX = 0;
		this.inputZ = 0;

		this.driftIntensity = 0;

	}

	init( model ) {

		// Another car may take the place of the one that was here. What else the container holds stays.
		if ( this.model ) this.container.remove( this.model );
		this.wheels = [];
		this.key = null;

		const vehicleModel = this.model = model.clone();

		this.container.add( vehicleModel );

		// Find body and wheel nodes
		vehicleModel.traverse( ( child ) => {

			const name = child.name.toLowerCase();

			if ( name === 'key' ) this.key = child;

			if ( name === 'body' ) {

				child.rotation.order = 'YXZ';
				this.bodyNode = child;

			} else if ( name.includes( 'wheel' ) ) {

				child.rotation.order = 'YXZ';
				this.wheels.push( child );

				if ( name.includes( 'front' ) && name.includes( 'left' ) ) this.wheelFL = child;
				if ( name.includes( 'front' ) && name.includes( 'right' ) ) this.wheelFR = child;
				if ( name.includes( 'back' ) && name.includes( 'left' ) ) this.wheelBL = child;
				if ( name.includes( 'back' ) && name.includes( 'right' ) ) this.wheelBR = child;

			}

			if ( child.isMesh ) {

				child.castShadow = true;
				child.receiveShadow = true;

			}

		} );

		return this.container;

	}


	// Fixed-step driving dynamics live in physics.js. This keeps the kit's sprung body and steering rig.
	pose( dt, run ) {

		this.container.position.set( run.x, run.y + 0.014, run.z );
		this.container.rotation.y = run.h;
		this.inputX = run.steer;
		this.linearSpeed = Math.min( 1.8, run.speed / 11 );
		this.airborne = run.air;
		this.lift = run.vy;
		this.acceleration += ( this.linearSpeed - this.acceleration ) * Math.min( 1, dt * 3 );
		this.driftIntensity = run.air || run.speed < 2 ? 0 : run.slip * 1.7 + ( run.drifting ? 0.35 : 0 );
		this.updateBody( dt );
		this.updateWheels( dt );
		if ( this.key ) this.key.rotation.y -= ( 0.25 + this.linearSpeed * 5 ) * dt;

	}

	updateBody( dt ) {

		if ( ! this.bodyNode ) return;

		// A body with its wheels inside leans less, and rises as it does, so that the wings never come down onto the tyres.
		const { lean } = this.model.userData, share = lean?.share ?? 1, body = this.bodyNode;
		const rise = () => lean ? Math.abs( body.rotation.z ) * lean.x + Math.abs( body.rotation.x ) * lean.z : 0;
		const ride = body.position.y - rise();

		this.bodyNode.rotation.x = lerpAngle(
			this.bodyNode.rotation.x,
			( -( this.linearSpeed - this.acceleration ) / 4 - ( this.airborne ? this.lift * 0.05 : 0 ) ) * share,
			dt * 10
		);

		this.bodyNode.rotation.z = lerpAngle(
			this.bodyNode.rotation.z,
			-( this.inputX / 5.5 ) * this.linearSpeed * share,
			dt * 5
		);

		this.bodyNode.position.y = THREE.MathUtils.lerp( ride, 0.4, dt * 5 ) + rise();

	}

	updateWheels( dt ) {

		for ( const wheel of this.wheels ) {

			wheel.rotation.x += this.linearSpeed * dt * 37;

		}

		if ( this.wheelFL ) {

			this.wheelFL.rotation.y = lerpAngle( this.wheelFL.rotation.y, -this.inputX / 1.5, dt * 10 );

		}

		if ( this.wheelFR ) {

			this.wheelFR.rotation.y = lerpAngle( this.wheelFR.rotation.y, -this.inputX / 1.5, dt * 10 );

		}

	}

}
